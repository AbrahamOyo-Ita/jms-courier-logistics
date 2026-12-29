import "server-only";

import { getPortalSession } from "@/server/auth/session";
import { adminDb, userDb } from "@/server/db";
import { getAdminScope } from "@/server/admin/operations";
import { isShipmentStatus, type ShipmentStatus } from "@/lib/tracking/statuses";

export type PrivateShipment = {
  id: string;
  trackingId: string;
  status: ShipmentStatus;
  origin: string;
  destination: string;
  eta: string | null;
  createdAt: string;
  events: { id: string; status: ShipmentStatus; occurredAt: string; location?: string; note?: string }[];
  pod: { method: string; createdAt: string; photoUrl: string | null; signatureUrl: string | null } | null;
  originPosition: { lat: number; lng: number } | null;
  destinationPosition: { lat: number; lng: number } | null;
  hasDocuments: boolean;
  riderReview: { jobId: string; rating: number | null } | null;
};

export async function getPrivateShipment(id: string, staffScoped = false): Promise<PrivateShipment | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const session = await getPortalSession();
  if (session.kind !== "user") return null;
  if (staffScoped) {
    const scope = await getAdminScope();
    if (!scope.available || scope.originCities?.length === 0) return null;
    const { data: allowed } = await adminDb().from("shipments").select("origin_city_id").eq("id", id).maybeSingle();
    if (!allowed || (scope.originCities && !scope.originCities.includes(allowed.origin_city_id))) return null;
  }
  const db = staffScoped ? adminDb() : await userDb();
  const { data: shipment } = await db
    .from("shipments")
    .select(
      "id,tracking_id,status,origin_city_id,destination_city_id,eta,created_at,origin_lat,origin_lng,destination_lat,destination_lng,sender_user_id",
    )
    .eq("id", id)
    .maybeSingle();
  if (!shipment || !isShipmentStatus(shipment.status)) return null;
  const [{ data: events }, { data: pod }, { data: invoice }] = await Promise.all([
    db
      .from("tracking_events")
      .select("id,status,city,country_code,note,occurred_at")
      .eq("shipment_id", id)
      .order("occurred_at", { ascending: false }),
    db
      .from("proof_of_delivery")
      .select("verification_method,created_at,photo_path,signature_path")
      .eq("shipment_id", id)
      .maybeSingle(),
    db.from("invoices").select("id").eq("shipment_id", id).maybeSingle(),
  ]);
  const signed = async (path: string | null): Promise<string | null> => {
    if (!path) return null;
    const { data } = await db.storage.from("shipment-media").createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  };
  const [photoUrl, signatureUrl] = pod
    ? await Promise.all([signed(pod.photo_path), signed(pod.signature_path)])
    : [null, null];
  let riderReview: { jobId: string; rating: number | null } | null = null;
  if (shipment.status === "delivered" && shipment.sender_user_id === session.user.id) {
    const { data: job } = await adminDb()
      .from("delivery_jobs")
      .select("id")
      .eq("shipment_id", id)
      .eq("kind", "delivery")
      .eq("status", "completed")
      .not("rider_id", "is", null)
      .limit(1)
      .maybeSingle();
    if (job) {
      const { data: review } = await adminDb()
        .from("rider_reviews")
        .select("rating")
        .eq("job_id", job.id)
        .maybeSingle();
      riderReview = { jobId: job.id, rating: review?.rating ?? null };
    }
  }
  return {
    id: shipment.id,
    trackingId: shipment.tracking_id,
    status: shipment.status,
    origin: shipment.origin_city_id,
    destination: shipment.destination_city_id,
    eta: shipment.eta,
    createdAt: shipment.created_at,
    events: (events ?? [])
      .filter((e) => isShipmentStatus(e.status))
      .map((e) => ({
        id: e.id,
        status: e.status as ShipmentStatus,
        occurredAt: e.occurred_at,
        location: [e.city, e.country_code].filter(Boolean).join(", ") || undefined,
        note: e.note ?? undefined,
      })),
    pod: pod ? { method: pod.verification_method, createdAt: pod.created_at, photoUrl, signatureUrl } : null,
    originPosition:
      typeof shipment.origin_lat === "number" && typeof shipment.origin_lng === "number"
        ? { lat: shipment.origin_lat, lng: shipment.origin_lng }
        : null,
    destinationPosition:
      typeof shipment.destination_lat === "number" && typeof shipment.destination_lng === "number"
        ? { lat: shipment.destination_lat, lng: shipment.destination_lng }
        : null,
    hasDocuments: Boolean(invoice),
    riderReview,
  };
}
