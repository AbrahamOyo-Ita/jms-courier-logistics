"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { BUY_SHIP_STATUS_META, buyShipFee, type BuyShipStatus, type FeeRule } from "@/lib/buyship/schema";
import { formatMoney } from "@/lib/pricing/engine";
import { advanceBuyShip, cancelBuyShipByStaff, quoteBuyShip } from "@/server/actions/admin-buy-ship";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { NumberInput } from "@/components/ui/number-input";

const control = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";
const toMinor = (v: string) => {
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
};

function useRun() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  const Msg = () => (msg ? <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p> : null);
  return { pending, run, setMsg, Msg };
}

export function QuoteForm({ id, currency, rule, ruleConfirmed }: { id: string; currency: "NGN" | "GHS"; rule: FeeRule; ruleConfirmed: boolean }) {
  const { pending, run, setMsg, Msg } = useRun();
  const [v, setV] = React.useState({ item: "", shipping: "", duties: "0", days: "3", note: "" });
  const item = toMinor(v.item);
  const fee = Number.isFinite(item) && item > 0 ? buyShipFee(rule, item) : 0;
  const total = [item, fee, toMinor(v.shipping), toMinor(v.duties)].reduce((n, x) => n + (Number.isFinite(x) ? x : 0), 0);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  if (!ruleConfirmed)
    return (
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        The {currency} service fee rule is still a placeholder. A super admin or finance officer must confirm it in Settings → Compliance and fees before quotes can be sent.
      </p>
    );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const nums = [item, toMinor(v.shipping), toMinor(v.duties)];
        if (nums.some((n) => !Number.isFinite(n)) || item <= 0) return setMsg({ ok: false, text: "Enter amounts as numbers." });
        run(() => quoteBuyShip({ id, itemCostMinor: item, shippingMinor: nums[1], dutiesMinor: nums[2], validDays: Number(v.days), note: v.note }));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Item cost in {currency} (incl. store tax and delivery to hub)
          <input required inputMode="decimal" value={v.item} onChange={set("item")} className={control} />
        </label>
        <label className="text-sm font-medium">
          Shipping to customer ({currency})
          <input required inputMode="decimal" value={v.shipping} onChange={set("shipping")} className={control} />
        </label>
        <label className="text-sm font-medium">
          Duties estimate ({currency})
          <input required inputMode="decimal" value={v.duties} onChange={set("duties")} className={control} />
        </label>
        <label className="text-sm font-medium">
          Quote valid for (days)
          <NumberInput required min={1} max={14} value={v.days} onChange={set("days")} className={control} />
        </label>
      </div>
      <label className="block text-sm font-medium">
        Note to customer (exchange rate used, stock notes)
        <textarea maxLength={2000} rows={2} value={v.note} onChange={set("note")} className="mt-1 w-full rounded-xl border bg-background p-3 text-sm" />
      </label>
      <p className="rounded-xl bg-muted/60 p-3 text-sm">
        Service fee {formatMoney(fee, currency)} · Total <strong className="font-mono">{formatMoney(total, currency)}</strong>
      </p>
      <button disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Send quote
      </button>
      <Msg />
    </form>
  );
}

export function AdvanceForm({ id, next, hasShipment }: { id: string; next: BuyShipStatus; hasShipment: boolean }) {
  const { pending, run, Msg } = useRun();
  const [v, setV] = React.useState({ note: "", storeOrderRef: "", inboundTracking: "", trackingId: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => advanceBuyShip({ id, status: next, ...v, trackingId: v.trackingId.trim().toUpperCase() }));
      }}
    >
      {next === "purchased" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Store order number
            <input required value={v.storeOrderRef} onChange={set("storeOrderRef")} className={control} />
          </label>
          <label className="text-sm font-medium">
            Store’s tracking to our hub (optional)
            <input value={v.inboundTracking} onChange={set("inboundTracking")} className={control} />
          </label>
        </div>
      ) : null}
      {next === "shipped" && !hasShipment ? (
        <label className="block text-sm font-medium">
          JMS tracking ID carrying these items
          <input required value={v.trackingId} onChange={set("trackingId")} placeholder="JMS-NG-NG-000431" className={`${control} font-mono uppercase`} />
        </label>
      ) : null}
      <label className="block text-sm font-medium">
        Note for the customer (optional)
        <input value={v.note} onChange={set("note")} className={control} />
      </label>
      <button disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Mark {BUY_SHIP_STATUS_META[next].label.toLowerCase()}
      </button>
      <Msg />
    </form>
  );
}

export function StaffCancel({ id, paid }: { id: string; paid: boolean }) {
  const { pending, run, Msg } = useRun();
  const [reason, setReason] = React.useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await confirmDialog({
            title: "Cancel this request?",
            description: paid ? "The full amount is refunded to the customer's JMS wallet." : undefined,
            confirmLabel: paid ? "Cancel and refund" : "Cancel request",
            danger: true,
          })
        )
          run(() => cancelBuyShipByStaff({ id, reason }));
      }}
    >
      <label className="block text-sm font-medium">
        Reason (sent to the customer)
        <input required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} className={control} />
      </label>
      <button disabled={pending} className="h-11 rounded-xl border border-red-200 px-5 text-sm font-semibold text-red-700 disabled:opacity-60">
        {paid ? "Cancel and refund to wallet" : "Cancel request"}
      </button>
      <Msg />
    </form>
  );
}
