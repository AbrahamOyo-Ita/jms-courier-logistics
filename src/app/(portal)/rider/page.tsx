import type { Metadata } from "next";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { RiderDashboard, type RiderJob } from "@/components/rider/rider-dashboard";

export const metadata: Metadata = { title: "Rider jobs" };

export default async function RiderHome() {
  const session = await getPortalSession();
  let jobs: RiderJob[] = [];
  let online = false;
  if (session.kind === "user") {
    const db = await userDb();
    const [jobsResult, presenceResult] = await Promise.all([
      db
        .from("delivery_jobs")
        .select("id,shipment_id,status,kind,created_at,offer_expires_at,commission_minor,commission_currency")
        .eq("rider_id", session.user.id)
        .in("status", ["assigned", "in_progress"])
        .order("created_at", { ascending: false })
        .limit(100),
      db.from("rider_presence").select("is_online").eq("rider_id", session.user.id).maybeSingle(),
    ]);
    if (jobsResult.error || presenceResult.error) throw new Error("Unable to load rider work.");
    online = presenceResult.data?.is_online ?? false;
    const ids = (jobsResult.data ?? []).map((job) => job.shipment_id);
    const { data: shipments, error } = ids.length
      ? await db
          .from("shipments")
          .select("id,tracking_id,status,origin_city_id,destination_city_id,eta,pickup_address,delivery_address")
          .in("id", ids)
      : { data: [], error: null };
    if (error) throw new Error("Unable to load assigned shipments.");
    const byId = new Map((shipments ?? []).map((shipment) => [shipment.id, shipment]));
    jobs = (jobsResult.data ?? []).flatMap((job) => {
      const shipment = byId.get(job.shipment_id);
      return shipment
        ? [
            {
              ...job,
              trackingId: shipment.tracking_id,
              shipmentStatus: shipment.status,
              origin: shipment.origin_city_id,
              destination: shipment.destination_city_id,
              eta: shipment.eta,
              pickupAddress: shipment.pickup_address,
              deliveryAddress: shipment.delivery_address,
            },
          ]
        : [];
    });
  }
  return <RiderDashboard jobs={jobs} online={online} riderId={session.kind === "user" ? session.user.id : null} />;
}
