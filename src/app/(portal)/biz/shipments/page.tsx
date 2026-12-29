import { ShipmentList } from "@/components/portal/shipment-list";
import { getMerchantContext } from "@/server/merchant/context";

export default async function Page() {
  const ctx = await getMerchantContext();
  return <ShipmentList basePath="/biz" heading="Business shipments" organizationId={ctx?.org.id} />;
}
