import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { ShipmentWorklist } from "@/components/admin/shipment-worklist";
import { getAdminScope, getAdminShipments } from "@/server/admin/operations";

export default async function Page() {
  await requireStaffPage(["super_admin", "country_admin", "operations_manager"]);
  const scope = await getAdminScope();
  const now = Date.now();
  const rows = (await getAdminShipments(scope)).filter(s =>
    ["on_hold", "customs_hold", "delivery_attempted", "address_issue", "damaged"].includes(s.status) ||
    (s.eta && Date.parse(s.eta) < now && !["delivered", "cancelled", "returned_to_sender"].includes(s.status)),
  );
  return <ShipmentWorklist rows={rows} title="Exception queue" description={`Held, failed and overdue deliveries · ${scope.label}`} preview={!scope.available} exceptions />;
}
