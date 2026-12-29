import { Scale, Undo2 } from "lucide-react";
import { formatMoney } from "@/lib/pricing/engine";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { BALANCE_REFERENCE, confirmBalanceCharge } from "@/server/payments/confirm";
import { PayBalanceButton } from "./pay-balance-button";

type Currency = "NGN" | "GHS";

/**
 * Price adjustments after hub weighing, shown on the customer's shipment page: a balance
 * to pay when the parcel was heavier, or the refund's progress when it was lighter.
 * On return from checkout (?balance=JMSADJ-…) the payment is verified with the provider.
 */
export async function BalanceDue({ shipmentId, basePath, returnedReference }: {
  shipmentId: string; basePath: "/app" | "/biz"; returnedReference?: string;
}) {
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured()) return null;
  const db = adminDb();
  let confirmation: "paid" | "pending" | null = null;
  if (returnedReference && BALANCE_REFERENCE.test(returnedReference)) {
    const { data: mine } = await db.from("balance_charges").select("id")
      .eq("reference", returnedReference).eq("user_id", session.user.id).eq("shipment_id", shipmentId).maybeSingle();
    if (mine) confirmation = (await confirmBalanceCharge(returnedReference).catch(() => null)) ? "paid" : "pending";
  }
  const [{ data: charges }, { data: payment }] = await Promise.all([
    db.from("balance_charges").select("id,amount_minor,currency,status,paid_at,created_at")
      .eq("shipment_id", shipmentId).eq("user_id", session.user.id).in("status", ["pending", "paid"])
      .order("created_at", { ascending: false }).limit(5),
    db.from("payments").select("id,user_id").eq("shipment_id", shipmentId).maybeSingle(),
  ]);
  const { data: refunds } = payment && payment.user_id === session.user.id
    ? await db.from("refunds").select("id,amount_minor,currency,status,reason,created_at")
        .eq("payment_id", payment.id).in("status", ["requested", "processing", "completed"])
        .order("created_at", { ascending: false }).limit(5)
    : { data: [] };
  const open = charges?.find((c) => c.status === "pending");
  if (!charges?.length && !refunds?.length && !confirmation) return null;

  return (
    <section aria-labelledby="adjustments-heading" className="mb-5 rounded-[24px] border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Scale className="size-5" /></span>
        <div>
          <h2 id="adjustments-heading" className="font-display text-lg font-bold">Price adjustments</h2>
          <p className="text-xs text-muted-foreground">Your parcel was weighed and measured at the JMS hub.</p>
        </div>
      </div>
      {confirmation && (
        <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm ${confirmation === "paid" ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`}>
          {confirmation === "paid" ? "Thank you. Your balance payment was verified." : "We have not received a verified balance payment yet. If you paid, check again shortly."}
        </p>
      )}
      {open && (
        <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-foreground">Balance to pay</p>
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-foreground">{formatMoney(Number(open.amount_minor), open.currency as Currency)}</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-foreground">The measured weight or size is higher than the booking. Your shipment continues once this is paid.</p>
          </div>
          <PayBalanceButton chargeId={open.id} basePath={basePath} label="Pay balance" />
        </div>
      )}
      <ul className="mt-4 divide-y text-sm">
        {charges?.filter((c) => c.status === "paid").map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
            <span>Balance paid{c.paid_at ? ` · ${new Date(c.paid_at).toLocaleDateString("en-GB")}` : ""}</span>
            <strong className="font-mono">{formatMoney(Number(c.amount_minor), c.currency as Currency)}</strong>
          </li>
        ))}
        {refunds?.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
            <span className="flex items-center gap-2"><Undo2 className="size-4 text-blue-700 dark:text-highlight" />
              Refund · {r.status === "completed" ? "sent to your card or account" : r.status === "processing" ? "being processed" : "awaiting approval"}
            </span>
            <strong className="font-mono">{formatMoney(Number(r.amount_minor), r.currency as Currency)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
