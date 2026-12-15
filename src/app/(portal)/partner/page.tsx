import type { Metadata } from "next";
import { getPartnerOrganization } from "@/server/phase6/partner";
import { userDb } from "@/server/db";
import { PartnerDashboard, type PartnerJob } from "@/components/partner/partner-dashboard";

export const metadata: Metadata = { title: "Partner contracts" };

export default async function PartnerHome() {
  const organization = await getPartnerOrganization();
  let jobs: PartnerJob[] = [];
  if (organization) {
    const db = await userDb();
    const { data, error } = await db
      .from("delivery_jobs")
      .select("id,shipment_id,status,kind,created_at,offer_expires_at,commission_minor,commission_currency")
      .eq("partner_org_id", organization.id)
      .eq("kind", "line_haul")
      .in("status", ["assigned", "in_progress", "completed"])
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Unable to load partner contracts.");
    const ids = (data ?? []).map((job) => job.shipment_id);
    const { data: shipments } = ids.length
      ? await db.from("shipments").select("id,tracking_id,origin_city_id,destination_city_id,status").in("id", ids)
      : { data: [] };
    const byId = new Map((shipments ?? []).map((shipment) => [shipment.id, shipment]));
    jobs = (data ?? []).flatMap((job) => {
      const shipment = byId.get(job.shipment_id);
      return shipment
        ? [
            {
              ...job,
              trackingId: shipment.tracking_id,
              origin: shipment.origin_city_id,
              destination: shipment.destination_city_id,
              shipmentStatus: shipment.status,
            },
          ]
        : [];
    });
  }
  return (
    <PartnerDashboard
      jobs={jobs}
      organizationName={organization?.name ?? null}
      isAdmin={organization?.isAdmin ?? false}
      orgId={organization?.id ?? null}
    />
  );
}
