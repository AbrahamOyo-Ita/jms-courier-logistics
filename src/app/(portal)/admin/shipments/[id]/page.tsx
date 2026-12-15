import { notFound } from "next/navigation";
import { ShipmentDetail } from "@/components/portal/shipment-detail";
import { getPrivateShipment } from "@/server/tracking/private-tracking";
import { ScanForm } from "@/components/portal/scan-form";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { ShipmentRefund } from "@/components/admin/finance/shipment-refund";
import { DispatchPanel } from "@/components/admin/dispatch-panel";
import { getDispatchData } from "@/server/admin/dispatch";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaffPage(STAFF_ROLES);
  const { id } = await params;
  const scope = await getAdminScope();
  if (!scope.available || scope.originCities?.length === 0) notFound();
  let q = adminDb().from("shipments").select("id,status,origin_city_id,paid_currency").eq("id", id);
  if (scope.originCities) q = q.in("origin_city_id", scope.originCities);
  const { data: permitted } = await q.maybeSingle();
  if (!permitted) notFound();
  const shipment = await getPrivateShipment(id, true);
  if (!shipment) notFound();
  const ops = session.ctx.roles.some(r => ["super_admin", "country_admin", "office_manager", "operations_manager"].includes(r));
  const dispatch = ops ? await getDispatchData(id, permitted.origin_city_id) : null;
  const finance = session.ctx.roles.some(r => r === "super_admin" || r === "finance_officer");
  let refund: { availableMinor: number; currency: "NGN" | "GHS"; provider: string } | null = null;
  if (finance) {
    const { data: payment } = await adminDb().from("payments").select("id,provider,status,amount_minor,currency").eq("shipment_id", id).maybeSingle();
    if (payment && (payment.status === "verified" || payment.status === "refunded")) {
      const { data: used } = await adminDb().from("refunds").select("amount_minor").eq("payment_id", payment.id).in("status", ["requested", "processing", "completed"]);
      refund = { provider: payment.provider, currency: payment.currency,
        availableMinor: Number(payment.amount_minor) - (used ?? []).reduce((n, r) => n + Number(r.amount_minor), 0) };
    }
  }
  return (
    <div className="space-y-6">
      <ShipmentDetail shipment={shipment} basePath="/admin" />
      {ops && <div className="mx-auto max-w-6xl"><ScanForm shipmentId={id} mode="staff" /></div>}
      {dispatch && <div className="mx-auto max-w-6xl"><DispatchPanel shipmentId={id} {...dispatch}
        currency={(permitted.paid_currency as "NGN" | "GHS" | null) ?? "NGN"}
        closed={["delivered", "cancelled", "returned_to_sender"].includes(permitted.status)} /></div>}
      {refund && <div className="mx-auto max-w-6xl"><ShipmentRefund shipmentId={id} {...refund} /></div>}
    </div>
  );
}
