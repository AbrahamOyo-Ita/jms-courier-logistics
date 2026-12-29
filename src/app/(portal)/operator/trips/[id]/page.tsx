import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TripOpsView } from "@/components/transport/trip-ops-view";
import { currentOperator } from "@/server/transport/context";
import { tripWithManifest } from "@/server/transport/driver-queries";

export const metadata: Metadata = { title: "Trip" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const op = await currentOperator();
  const data = op ? await tripWithManifest(id) : null;
  if (!data || data.trip.operator_id !== op!.orgId) notFound();
  return <TripOpsView data={data} isDriver={false} />;
}
