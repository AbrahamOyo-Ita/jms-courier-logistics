import "server-only";

import { EXCEPTIONS } from "@/lib/tracking/statuses";
import {
  addDays,
  arrivalWeek,
  dailyTrend,
  utcDayStart,
  type ArrivalDay,
  type TrendData,
} from "@/lib/dashboard-periods";
import { adminDb } from "@/server/db";
import type { AdminScope } from "@/server/admin/operations";

export type DueParcel = { id: string; trackingId: string; destination: string; delivered: boolean };
export type OnlineRider = { id: string; name: string; phone: string | null; city: string | null; jobs: number };

/** Every block loads on its own: null means "could not be loaded", never "zero". */
export type DashboardExtras = {
  arrivals: { week: ArrivalDay[]; dueToday: DueParcel[]; dueTodayTotal: number; dueTodayDone: number } | null;
  riders: { list: OnlineRider[]; total: number } | null;
  trends: { bookings: TrendData | null; deliveries: TrendData | null; holdUps: TrendData | null };
  openTickets: number | null;
};

const PAGE = 1000;
const MAX_PAGES = 10;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Reads every row up to 10,000. Beyond that it throws, so a chart is never drawn from part of the data. */
async function readAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const { data, error } = await page(i * PAGE, (i + 1) * PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
  throw new Error("Too many rows to chart.");
}

async function soft<T>(block: string, load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (e) {
    console.error(JSON.stringify({ level: "error", msg: "dashboard_block_failed", block, error: String(e) }));
    return null;
  }
}

/** Constrained to the staff member's cities, like getAdminDashboard(). */
export async function getDashboardExtras(
  scope: AdminScope,
  opts: { showPhones: boolean },
): Promise<DashboardExtras | null> {
  if (!scope.available || scope.originCities?.length === 0) return null;
  const db = adminDb();
  const cities = scope.originCities;
  const now = new Date();
  const today = utcDayStart(now);
  const since = addDays(today, -55).toISOString();

  const events = (statuses: readonly string[]) =>
    readAll<{ occurred_at: string }>((from, to) => {
      let q = db
        .from("tracking_events")
        .select("occurred_at,shipments!inner(origin_city_id)")
        .in("status", [...statuses])
        .is("correction_of", null)
        .gte("occurred_at", since);
      if (cities) q = q.in("shipments.origin_city_id", cities);
      return q.order("id").range(from, to);
    }).then((rows) =>
      dailyTrend(
        rows.map((r) => r.occurred_at),
        now,
      ),
    );

  const [arrivals, riders, bookings, deliveries, holdUps, openTickets] = await Promise.all([
    soft("arrivals", async () => {
      const rows = await readAll<{
        id: string;
        tracking_id: string;
        destination_city_id: string;
        status: string;
        eta: string;
      }>((from, to) => {
        let q = db
          .from("shipments")
          .select("id,tracking_id,destination_city_id,status,eta")
          .gte("eta", today.toISOString())
          .lt("eta", addDays(today, 7).toISOString())
          .not("status", "in", "(cancelled,returned_to_sender)");
        if (cities) q = q.in("origin_city_id", cities);
        return q.order("eta").order("id").range(from, to);
      });
      const tomorrow = addDays(today, 1).getTime();
      const due = rows
        .filter((r) => new Date(r.eta).getTime() < tomorrow)
        .map((r) => ({
          id: r.id,
          trackingId: r.tracking_id,
          destination: r.destination_city_id,
          delivered: r.status === "delivered",
        }))
        .sort((a, b) => Number(a.delivered) - Number(b.delivered));
      return {
        week: arrivalWeek(
          rows.map((r) => r.eta),
          now,
        ),
        dueToday: due.slice(0, 7),
        dueTodayTotal: due.length,
        dueTodayDone: due.filter((d) => d.delivered).length,
      };
    }),
    soft("riders", async () => {
      const online = await readAll<{ rider_id: string }>((from, to) =>
        db.from("rider_presence").select("rider_id").eq("is_online", true).order("rider_id").range(from, to),
      );
      if (!online.length) return { list: [], total: 0 };
      const approved = await readAll<{ user_id: string; service_city_id: string | null }>((from, to) => {
        let q = db.from("rider_applications").select("user_id,service_city_id").eq("status", "approved");
        if (cities) q = q.in("service_city_id", cities);
        return q.order("user_id").range(from, to);
      });
      const cityOf = new Map(approved.map((a) => [a.user_id, a.service_city_id]));
      const ids = online.map((o) => o.rider_id).filter((id) => cityOf.has(id));
      const shown = ids.slice(0, 7);
      if (!shown.length) return { list: [], total: 0 };
      const [people, jobs] = await Promise.all([
        db.from("profiles").select("id,full_name,phone").in("id", shown),
        db.from("delivery_jobs").select("rider_id").in("rider_id", shown).eq("status", "in_progress"),
      ]);
      if (people.error || jobs.error) throw new Error("Unable to load riders.");
      const active = new Map<string, number>();
      for (const j of jobs.data ?? []) active.set(j.rider_id, (active.get(j.rider_id) ?? 0) + 1);
      return {
        total: ids.length,
        list: (people.data ?? []).map((p) => ({
          id: p.id as string,
          name: (p.full_name as string) || "Unnamed rider",
          phone: opts.showPhones ? (p.phone as string | null) : null,
          city: cityOf.get(p.id) ?? null,
          jobs: active.get(p.id) ?? 0,
        })),
      };
    }),
    soft("bookings", async () => {
      const rows = await readAll<{ created_at: string }>((from, to) => {
        let q = db.from("shipments").select("created_at").gte("created_at", since);
        if (cities) q = q.in("origin_city_id", cities);
        return q.order("id").range(from, to);
      });
      return dailyTrend(
        rows.map((r) => r.created_at),
        now,
      );
    }),
    soft("deliveries", () => events(["delivered"])),
    soft("hold_ups", () => events(EXCEPTIONS.filter((s) => s !== "cancelled" && s !== "returned_to_sender"))),
    soft("tickets", async () => {
      const { count, error } = await db
        .from("support_tickets")
        .select("id", { count: "exact", head: true })
        .not("status", "in", "(resolved,closed)");
      if (error) throw new Error(error.message);
      return count ?? 0;
    }),
  ]);
  return { arrivals, riders, trends: { bookings, deliveries, holdUps }, openTickets };
}
