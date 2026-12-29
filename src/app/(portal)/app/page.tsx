import type { Metadata } from "next";

import { CustomerDashboard, type CustomerData, type NextTrip } from "@/components/customer/customer-dashboard";
import type { ShipmentRow } from "@/components/dashboard/shipment-table";
import { adminDb, userDb } from "@/server/db";
import { signedInUser } from "@/server/transport/context";
import { listServices, walletBalance } from "@/server/transport/queries";

export const metadata: Metadata = { title: "Home" };

const FINISHED = "(delivered,cancelled,returned_to_sender)";

/** Customer home: parcels, wallet and the two primary services (PART D, D3). */
export default async function CustomerHome() {
  const [user, services] = await Promise.all([signedInUser(), listServices()]);
  return (
    <CustomerDashboard
      name={user?.name?.split(" ")[0] ?? null}
      data={user ? await loadCustomer(user.id) : null}
      liveModes={services.filter((s) => s.status === "active").map((s) => s.mode)}
    />
  );
}

async function loadCustomer(userId: string): Promise<CustomerData> {
  // Row level security limits these to parcels the person sent or is receiving.
  const db = await userDb();
  const count = () => db.from("shipments").select("id", { count: "exact", head: true }).is("organization_id", null);
  const [active, delivered, recent, walletMinor, trips] = await Promise.all([
    count().not("status", "in", FINISHED),
    count().eq("status", "delivered"),
    db
      .from("shipments")
      .select("id,tracking_id,status,origin_city_id,destination_city_id,created_at,eta")
      .is("organization_id", null)
      .order("created_at", { ascending: false })
      .limit(6),
    walletBalance(userId).catch(() => null),
    adminDb()
      .from("transport_bookings")
      .select(
        "id,trips!inner(departure_at,transport_routes(origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name)))",
      )
      .eq("user_id", userId)
      .eq("status", "confirmed")
      .gte("trips.departure_at", new Date().toISOString())
      .limit(50),
  ]);
  type TripRow = {
    id: string;
    trips: { departure_at: string; transport_routes: { origin: { name: string }; destination: { name: string } } };
  };
  const next = ((trips.data ?? []) as unknown as TripRow[]).sort((a, b) =>
    a.trips.departure_at.localeCompare(b.trips.departure_at),
  )[0];
  const nextTrip: NextTrip | null = next
    ? {
        id: next.id,
        from: next.trips.transport_routes.origin.name,
        to: next.trips.transport_routes.destination.name,
        departureAt: next.trips.departure_at,
      }
    : null;
  return {
    active: active.error ? null : (active.count ?? 0),
    delivered: delivered.error ? null : (delivered.count ?? 0),
    recent: recent.error ? null : ((recent.data ?? []) as ShipmentRow[]),
    walletMinor,
    nextTrip,
  };
}
