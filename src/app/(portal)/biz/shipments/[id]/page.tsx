import { notFound } from "next/navigation";
import { BalanceDue } from "@/components/finance/balance-due";
import { ShipmentDetail } from "@/components/portal/shipment-detail";
import { getPrivateShipment } from "@/server/tracking/private-tracking";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ balance?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const shipment = await getPrivateShipment(id);
  if (!shipment) notFound();
  return <>
    <BalanceDue shipmentId={shipment.id} basePath="/biz" returnedReference={query.balance} />
    <ShipmentDetail shipment={shipment} basePath="/biz" />
  </>;
}
