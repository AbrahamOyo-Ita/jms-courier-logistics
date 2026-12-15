import "server-only";

import type { DispatchJob, DispatchOption } from "@/components/admin/dispatch-panel";
import { adminDb } from "@/server/db";

/** Jobs on a shipment plus the approved riders and partners ops can offer work to. */
export async function getDispatchData(shipmentId: string, originCityId: string) {
  const db = adminDb();
  const [jobsResult, ridersResult, partnersResult] = await Promise.all([
    db
      .from("delivery_jobs")
      .select(
        "id,kind,status,rider_id,partner_org_id,commission_minor,commission_currency,offer_expires_at,created_at",
      )
      .eq("shipment_id", shipmentId)
      .order("created_at", { ascending: false })
      .limit(30),
    db
      .from("rider_applications")
      .select("user_id,service_city_id,vehicle_type")
      .eq("status", "approved")
      .limit(500),
    db.from("organizations").select("id,name,country_code").eq("kind", "partner").eq("status", "approved").order("name"),
  ]);
  const riderIds = [
    ...new Set([
      ...(ridersResult.data ?? []).map((r) => r.user_id as string),
      ...(jobsResult.data ?? []).map((j) => j.rider_id as string | null).filter((x): x is string => Boolean(x)),
    ]),
  ];
  const { data: profiles } = riderIds.length
    ? await db.from("profiles").select("id,full_name").in("id", riderIds)
    : { data: [] as { id: string; full_name: string }[] };
  const name = new Map((profiles ?? []).map((p) => [p.id as string, (p.full_name as string) || "Rider"]));
  const orgName = new Map((partnersResult.data ?? []).map((o) => [o.id as string, o.name as string]));

  const riders: DispatchOption[] = (ridersResult.data ?? [])
    .map((r) => ({
      id: r.user_id as string,
      name: name.get(r.user_id as string) ?? "Rider",
      detail: [r.service_city_id, r.vehicle_type].filter(Boolean).join(", ") || undefined,
      local: r.service_city_id === originCityId,
    }))
    // Riders based in the shipment's origin city first.
    .sort((a, b) => Number(b.local) - Number(a.local) || a.name.localeCompare(b.name))
    .map(({ local: _local, ...rest }) => rest);
  const partners: DispatchOption[] = (partnersResult.data ?? []).map((o) => ({
    id: o.id as string,
    name: o.name as string,
    detail: o.country_code as string,
  }));
  const jobs: DispatchJob[] = (jobsResult.data ?? []).map((j) => ({
    id: j.id,
    kind: j.kind,
    status: j.status,
    assigneeType: j.rider_id ? "rider" : "partner",
    assignee: j.rider_id
      ? (name.get(j.rider_id) ?? "Rider")
      : j.partner_org_id
        ? (orgName.get(j.partner_org_id) ?? "Partner company")
        : "Unassigned",
    commission_minor: j.commission_minor === null ? null : Number(j.commission_minor),
    commission_currency: j.commission_currency,
    offer_expires_at: j.offer_expires_at,
    created_at: j.created_at,
  }));
  return { jobs, riders, partners };
}
