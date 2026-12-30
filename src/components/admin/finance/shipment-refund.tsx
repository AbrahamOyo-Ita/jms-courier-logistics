"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { formatMoney } from "@/lib/pricing/engine";
import { isRefundable } from "@/lib/payments/counter";
import { createRefund } from "@/server/actions/admin-finance";

type Currency = "NGN" | "GHS";

/** Finance: request a full or partial refund on this shipment's payment (approved by a second colleague). */
export function ShipmentRefund({ shipmentId, availableMinor, currency, provider }: {
  shipmentId: string; availableMinor: number; currency: Currency; provider: string;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const refundable = isRefundable(provider);

  function submit(form: FormData) {
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(form.get("amount") ?? "").replace(/,/g, "").trim());
    if (!m) { setMessage({ ok: false, text: "Enter the amount as a number with up to two decimals." }); return; }
    const amountMinor = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
    start(async () => {
      const r = await createRefund({ shipmentId, amountMinor, reason: form.get("reason") });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  }

  return (
    <section aria-labelledby="shipment-refund" className="rounded-[24px] border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Undo2 className="size-5" /></span>
        <div>
          <h3 id="shipment-refund" className="font-display text-lg font-bold">Refund</h3>
          <p className="text-sm text-muted-foreground">Left to refund: <strong className="font-mono">{formatMoney(availableMinor, currency)}</strong>. To cancel the shipment, record a “cancelled” event with the reason, then refund here.</p>
        </div>
      </div>
      {!refundable ? <p className="mt-4 text-sm text-muted-foreground">This booking was not paid by card or bank transfer, so it is settled outside the provider.</p>
        : availableMinor <= 0 ? <p className="mt-4 text-sm text-muted-foreground">The payment has been fully refunded.</p>
        : <form action={submit} className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
            <label className="text-sm font-medium">Amount ({currency})
              <input name="amount" inputMode="decimal" required defaultValue={(availableMinor / 100).toFixed(2)} className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono" /></label>
            <label className="text-sm font-medium">Reason
              <input name="reason" required minLength={5} maxLength={1000} placeholder="e.g. Cancelled before pickup at customer request" className="mt-1 h-11 w-full rounded-xl border bg-background px-3" /></label>
            <button disabled={pending} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "Saving…" : "Request refund"}</button>
          </form>}
      {message && <p role="status" className={`mt-3 text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>{message.text} {message.ok && <Link href="/admin/finance/refunds" className="font-semibold underline">Open refunds</Link>}</p>}
    </section>
  );
}
