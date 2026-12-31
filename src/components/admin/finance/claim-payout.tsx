"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote } from "lucide-react";
import { formatMoney } from "@/lib/pricing/engine";
import { payClaim } from "@/server/actions/admin-finance";
import { StatusChip } from "./finance-shell";
import { confirmDialog } from "@/components/ui/confirm-dialog";

type Currency = "NGN" | "GHS";

export function ClaimPayout({ claimId, status, amountMinor, currency, canPay, refundable, counter, refunds }: {
  claimId: string; status: string; amountMinor: number | null; currency: Currency | null; canPay: boolean;
  /** Can the original card or bank payment take this refund? */
  refundable: boolean;
  /** Paid by hand at a JMS counter, so it is handed back by hand. */
  counter: boolean;
  refunds: { id: string; status: string; amount_minor: number; currency: Currency; created_at: string }[];
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  if (status !== "approved" && status !== "paid" && refunds.length === 0) return null;
  const amount = amountMinor && currency ? formatMoney(amountMinor, currency) : null;

  const pay = async (method: "refund" | "wallet") => {
    const where = method === "refund" ? counter ? "back to the customer by hand. Confirm only once they have it" : "back to the original card or bank account" : "to the customer's JMS wallet";
    if (!(await confirmDialog({ title: `Pay ${amount}?`, description: `The money goes ${where}.`, confirmLabel: "Pay claim" }))) return;
    start(async () => {
      const r = await payClaim({ claimId, method });
      setMessage({ ok: r.ok, text: r.message });
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="claim-payout" className="rounded-[24px] border bg-card p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Banknote className="size-5" /></span>
        <div>
          <h3 id="claim-payout" className="font-display text-lg font-bold">Claim payout</h3>
          <p className="text-sm text-muted-foreground">{status === "paid" ? "This claim has been paid." : amount ? `Approved amount: ${amount}` : "No approved amount."}</p>
        </div>
      </div>
      {status === "approved" && amount && (canPay ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={pending || !refundable} onClick={() => pay("refund")} title={refundable ? undefined : "The original payment cannot take this refund"}
            className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{counter ? "Record as paid back by hand" : "Refund to original payment"}</button>
          <button type="button" disabled={pending} onClick={() => pay("wallet")} className="h-11 rounded-xl border px-5 text-sm font-bold">Credit customer wallet</button>
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground">A finance officer pays approved claims.</p>)}
      {message && <p role="status" className={`mt-3 rounded-xl px-4 py-2.5 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
      {refunds.length > 0 && (
        <ul className="mt-4 divide-y border-t text-sm">
          {refunds.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
              <span>Refund · {new Date(r.created_at).toLocaleDateString("en-GB")}</span>
              <span className="flex items-center gap-3"><StatusChip status={r.status} /><strong className="font-mono">{formatMoney(r.amount_minor, r.currency)}</strong></span>
            </li>
          ))}
          <li className="pt-2.5"><Link href="/admin/finance/refunds" className="text-sm font-semibold text-blue-700 dark:text-highlight">Open refunds →</Link></li>
        </ul>
      )}
    </section>
  );
}
