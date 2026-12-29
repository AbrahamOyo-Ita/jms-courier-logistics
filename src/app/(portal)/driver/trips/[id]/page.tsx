import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TripOpsView } from "@/components/transport/trip-ops-view";
import { driverFor, operatorFor, signedInUser } from "@/server/transport/context";
import { tripWithManifest } from "@/server/transport/driver-queries";

export const metadata: Metadata = { title: "Trip" };

/** Passenger manifest (with emergency contacts) and trip controls. Driver or operator only. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await signedInUser();
  if (!user) notFound();
  const data = await tripWithManifest(id);
  const [driver, op] = await Promise.all([driverFor(user.id), operatorFor(user.id)]);
  if (!data || (driver?.id !== data.trip.driver_id && op?.orgId !== data.trip.operator_id)) notFound();
  return <TripOpsView data={data} isDriver={driver?.id === data.trip.driver_id} scanHref="/driver/scan" />;
}
