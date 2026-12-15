import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { ShipmentWorklist } from "@/components/admin/shipment-worklist";
import { getAdminScope, getAdminShipments } from "@/server/admin/operations";

export default async function Page() {
  await requireStaffPage(STAFF_ROLES);
  const scope = await getAdminScope();
  const rows = await getAdminShipments(scope);
  return <ShipmentWorklist rows={rows} title="Shipments" description={`Search and manage deliveries · ${scope.label}`} preview={!scope.available} />;
}
