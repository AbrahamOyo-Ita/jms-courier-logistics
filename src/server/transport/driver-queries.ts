import "server-only";

import { adminDb } from "@/server/db";

export type DriverTrip = {
  id: string;
  reference: string;
  departure_at: string;
  arrival_at: string;
  status: string;
  is_delayed: boolean;
  seats_total: number;
  vehicles: { make_model: string; registration: string };
  transport_routes: { origin: { name: string; address: string }; destination: { name: string; address: string } };
};

const SELECT =
  "id,reference,departure_at,arrival_at,status,is_delayed,seats_total,vehicles(make_model,registration),transport_routes(origin:terminals!transport_routes_origin_terminal_id_fkey(name,address),destination:terminals!transport_routes_destination_terminal_id_fkey(name,address))";

export async function driverTrips(driverId: string, opts: { open?: boolean } = {}): Promise<DriverTrip[]> {
  let q = adminDb()
    .from("trips")
    .select(SELECT)
    .eq("driver_id", driverId)
    .gte("departure_at", new Date(Date.now() - 2 * 86_400_000).toISOString())
    .order("departure_at")
    .limit(60);
  if (opts.open) q = q.in("status", ["scheduled", "boarding", "boarding_completed"]);
  return ((await q).data ?? []) as unknown as DriverTrip[];
}

export async function tripWithManifest(tripId: string) {
  const db = adminDb();
  const { data: trip } = await db
    .from("trips")
    .select(`${SELECT},driver_id,operator_id,mode`)
    .eq("id", tripId)
    .maybeSingle();
  if (!trip) return null;
  const { data: tickets } = await db
    .from("tickets")
    .select(
      "id,reference,seat_label,passenger_name,passenger_phone,passenger_type,id_type,id_last4,emergency_contact_name,emergency_contact_phone,status,boarded_at",
    )
    .eq("trip_id", tripId)
    .neq("status", "cancelled")
    .order("seat_label");
  return {
    trip: trip as unknown as DriverTrip & { driver_id: string; operator_id: string; mode: string },
    tickets: tickets ?? [],
  };
}
