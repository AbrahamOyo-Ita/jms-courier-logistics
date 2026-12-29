import { getPartnerOrganization } from "@/server/phase6/partner";
import { userDb } from "@/server/db";
import { PartnerHandover } from "@/components/partner/partner-handover";

export default async function Page() {
  const org = await getPartnerOrganization();
  let jobs: { shipmentId: string; trackingId: string }[] = [];
  if (org) {
    const db = await userDb();
    const { data } = await db
      .from("delivery_jobs")
      .select("shipment_id")
      .eq("partner_org_id", org.id)
      .eq("status", "in_progress")
      .eq("kind", "line_haul");
    const ids = [...new Set((data ?? []).map((job) => job.shipment_id))];
    const { data: shipments } = ids.length
      ? await db.from("shipments").select("id,tracking_id").in("id", ids)
      : { data: [] };
    jobs = (shipments ?? []).map((shipment) => ({ shipmentId: shipment.id, trackingId: shipment.tracking_id }));
  }
  return <PartnerHandover jobs={jobs} />;
}
