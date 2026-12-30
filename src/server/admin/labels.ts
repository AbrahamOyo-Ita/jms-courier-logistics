import "server-only";

import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { loadShipmentLabels, type LabelData } from "@/server/documents/labels";

/** A booking's ticket, if it is inside this staff member's locations. Callers check the role. */
export async function findBookingLabel(trackingId: string): Promise<{ shipmentId: string; label: LabelData } | null> {
  const id = normaliseTrackingId(trackingId);
  const scope = await getAdminScope();
  if (!id || !scope.available || scope.originCities?.length === 0) return null;
  let query = adminDb().from("shipments").select("id").eq("tracking_id", id);
  if (scope.originCities) query = query.in("origin_city_id", scope.originCities);
  const { data } = await query.maybeSingle();
  if (!data) return null;
  const [label] = await loadShipmentLabels([data.id]);
  return label ? { shipmentId: data.id, label } : null;
}
