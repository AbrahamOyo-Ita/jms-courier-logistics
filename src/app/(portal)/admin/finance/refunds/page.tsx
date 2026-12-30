import { Undo2 } from "lucide-react";
import { FinanceShell } from "@/components/admin/finance/finance-shell";
import { RefundQueue, type ChargeRow, type RefundRow } from "@/components/admin/finance/refund-queue";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Refunds and adjustments" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const live = session.kind === "user" && adminConfigured();
  let refunds: RefundRow[] = [];
  let charges: ChargeRow[] = [];
  if (live) {
    const db = adminDb();
    const [r, c] = await Promise.all([
      db.from("refunds").select("id,reference,amount_minor,currency,status,reason,created_at,claim_id,measurement_id,requested_by,provider_refund_id,payment_id")
        .order("created_at", { ascending: false }).limit(500),
      db.from("balance_charges").select("id,amount_minor,currency,status,created_at,shipment_id,paid_at,user_id")
        .order("created_at", { ascending: false }).limit(500),
    ]);
    if (r.error || c.error) throw new Error("Unable to load refunds.");
    const paymentIds = [...new Set((r.data ?? []).map((x) => x.payment_id))];
    const { data: payments } = paymentIds.length
      ? await db.from("payments").select("id,shipment_id,provider").in("id", paymentIds) : { data: [] };
    const providerOf = new Map((payments ?? []).map((p) => [p.id, p.provider as string]));
    const shipmentOf = new Map((payments ?? []).map((p) => [p.id, p.shipment_id as string | null]));
    const shipmentIds = [...new Set([...(payments ?? []).map((p) => p.shipment_id), ...(c.data ?? []).map((x) => x.shipment_id)].filter(Boolean))] as string[];
    const { data: shipments } = shipmentIds.length
      ? await db.from("shipments").select("id,tracking_id").in("id", shipmentIds) : { data: [] };
    const tracking = new Map((shipments ?? []).map((s) => [s.id, s.tracking_id as string]));
    refunds = (r.data ?? []).map((x) => {
      const shipmentId = shipmentOf.get(x.payment_id) ?? null;
      return { ...x, amount_minor: Number(x.amount_minor), shipment_id: shipmentId, provider: providerOf.get(x.payment_id) ?? "",
        tracking_id: shipmentId ? tracking.get(shipmentId) ?? null : null,
        requested_by_me: x.requested_by === session.user.id };
    });
    charges = (c.data ?? []).map(({ user_id, ...x }) => ({ ...x, walk_in: user_id === null, amount_minor: Number(x.amount_minor), tracking_id: tracking.get(x.shipment_id) ?? null }));
  }
  return (
    <FinanceShell active="/admin/finance/refunds" icon={Undo2} title="Refunds and adjustments" preview={!live}
      description="Refunds go back to the original card or bank account through Paystack or Flutterwave. Money taken at a counter is handed back by hand and recorded here. Each refund needs a second finance colleague to approve it. Balance charges open when a parcel weighs more at the hub than booked.">
      <RefundQueue refunds={refunds} charges={charges} isSuperAdmin={session.user.roles.includes("super_admin")} />
    </FinanceShell>
  );
}
