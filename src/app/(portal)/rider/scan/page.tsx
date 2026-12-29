import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { RiderScanLookup } from "@/components/rider/scan-lookup";

export default async function Page() {
  const session = await getPortalSession();
  let rows: { id: string; trackingId: string }[] = [];
  if (session.kind === "user") {
    const db = await userDb();
    const { data: jobs } = await db
      .from("delivery_jobs")
      .select("shipment_id")
      .eq("rider_id", session.user.id)
      .in("status", ["assigned", "in_progress"]);
    const ids = [...new Set((jobs ?? []).map((job) => job.shipment_id))];
    const { data: shipments } = ids.length
      ? await db.from("shipments").select("id,tracking_id").in("id", ids)
      : { data: [] };
    rows = (shipments ?? []).map((shipment) => ({ id: shipment.id, trackingId: shipment.tracking_id }));
  }
  return <RiderScanLookup jobs={rows} />;
}
