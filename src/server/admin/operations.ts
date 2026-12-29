import "server-only";

import { CITIES } from "@/lib/network/seed";
import { EXCEPTIONS, MILESTONES, type ShipmentStatus } from "@/lib/tracking/statuses";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";

export type AdminShipment = {
  id: string;
  tracking_id: string;
  status: ShipmentStatus;
  origin_city_id: string;
  destination_city_id: string;
  created_at: string;
  updated_at: string;
  eta: string | null;
};

export type AdminScope = { label: string; originCities: string[] | null; available: boolean };

/** Service-role reads are constrained here before any dashboard data is returned. */
export async function getAdminScope(): Promise<AdminScope> {
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured())
    return { label: "Preview", originCities: [], available: false };
  const { data, error } = await adminDb()
    .from("user_roles")
    .select("role,country_code,office_id")
    .eq("user_id", session.user.id);
  if (error) throw new Error("Unable to read your assigned scope.");
  const scopes = data ?? [];
  if (scopes.some((s) => s.role === "super_admin"))
    return { label: "All locations", originCities: null, available: true };
  const cities = new Set<string>();
  const officeIds = [...new Set(scopes.map(s => s.office_id).filter((id): id is string => Boolean(id)))];
  const countryCodes = [...new Set(scopes.filter(s => !s.office_id).map(s => s.country_code).filter((code): code is string => Boolean(code)))];
  const [officesResult, citiesResult] = await Promise.all([
    officeIds.length ? adminDb().from("offices").select("city_id").in("id", officeIds) : Promise.resolve({ data: [], error: null }),
    countryCodes.length ? adminDb().from("cities").select("id").in("country_code", countryCodes) : Promise.resolve({ data: [], error: null }),
  ]);
  if (officesResult.error || citiesResult.error) throw new Error("Unable to read location assignments.");
  for (const office of officesResult.data ?? []) cities.add(office.city_id);
  for (const city of citiesResult.data ?? []) cities.add(city.id);
  const countries = [...new Set(scopes.map((s) => s.country_code).filter(Boolean))];
  return {
    label: scopes.some((s) => s.office_id)
      ? "Assigned office"
      : countries.length ? countries.join(" + ") : "No location assigned",
    originCities: [...cities],
    available: true,
  };
}

export async function getAdminShipments(scope: AdminScope, limit = 500): Promise<AdminShipment[]> {
  if (!scope.available || scope.originCities?.length === 0) return [];
  let query = adminDb()
    .from("shipments")
    .select("id,tracking_id,status,origin_city_id,destination_city_id,created_at,updated_at,eta")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (scope.originCities) query = query.in("origin_city_id", scope.originCities);
  const { data, error } = await query;
  if (error) throw new Error("Unable to load shipments.");
  return (data ?? []) as AdminShipment[];
}

export async function getAdminDashboard(scope: AdminScope) {
  if (!scope.available || scope.originCities?.length === 0) return null;
  const db = adminDb();
  const now = new Date();
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - (6 - i));
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return { start: start.toISOString(), end: end.toISOString(), label: start.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) };
  });
  const count = async (status?: string, start?: string, end?: string) => {
    let q = db.from("shipments").select("id", { count: "exact", head: true });
    if (scope.originCities) q = q.in("origin_city_id", scope.originCities);
    if (status) q = q.eq("status", status);
    if (start) q = q.gte("created_at", start);
    if (end) q = q.lt("created_at", end);
    const result = await q;
    if (result.error) throw new Error("Unable to load dashboard counts.");
    return result.count ?? 0;
  };
  const [todayBookings, weekly, statuses, recent] = await Promise.all([
    count(undefined, today.toISOString()),
    Promise.all(days.map((d) => count(undefined, d.start, d.end))),
    Promise.all([...MILESTONES, ...EXCEPTIONS].map((s) => count(s))),
    getAdminShipments(scope, 6),
  ]);
  const byStatus = Object.fromEntries([...MILESTONES, ...EXCEPTIONS].map((s, i) => [s, statuses[i] ?? 0])) as Record<ShipmentStatus, number>;
  const exceptionCount = EXCEPTIONS.filter((s) => s !== "cancelled" && s !== "returned_to_sender").reduce((sum, s) => sum + byStatus[s], 0);
  let overdueQuery = db.from("shipments").select("id", { count: "exact", head: true })
    .lt("eta", now.toISOString()).not("status", "in", '(delivered,cancelled,returned_to_sender)');
  if (scope.originCities) overdueQuery = overdueQuery.in("origin_city_id", scope.originCities);
  const overdue = await overdueQuery;
  if (overdue.error) throw new Error("Unable to load SLA counts.");
  const countries = scope.originCities ? [...new Set(CITIES.filter(c => scope.originCities!.includes(c.id)).map(c => c.countryCode))] : null;
  let approvalsQuery = db.from("organizations").select("id", { count: "exact", head: true }).eq("status", "submitted");
  if (countries) approvalsQuery = approvalsQuery.in("country_code", countries);
  let ridersQuery = db.from("rider_applications").select("id", { count: "exact", head: true }).eq("status", "submitted");
  if (scope.originCities) ridersQuery = ridersQuery.in("service_city_id", scope.originCities);
  const [organizations, riders, revenueResult] = await Promise.all([
    approvalsQuery, ridersQuery,
    db.rpc("admin_revenue_today", { p_origin_cities: scope.originCities }),
  ]);
  if (organizations.error || riders.error) throw new Error("Unable to load approval counts.");
  if (revenueResult.error) throw new Error("Unable to load revenue totals.");
  const revenueRows = (revenueResult.data ?? []) as { currency: string; amount_minor: number }[];
  return {
    todayBookings, weekly: days.map((d, i) => ({ label: d.label, count: weekly[i] ?? 0 })),
    byStatus, exceptionCount, slaBreaches: overdue.count ?? 0,
    pendingApprovals: (organizations.count ?? 0) + (riders.count ?? 0), recent,
    revenueToday: {
      NGN: Number(revenueRows.find(r => r.currency === "NGN")?.amount_minor ?? 0),
      GHS: Number(revenueRows.find(r => r.currency === "GHS")?.amount_minor ?? 0),
    },
  };
}
