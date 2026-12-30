"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { COUNTER_METHOD_META, COUNTER_METHODS, type CounterMethod } from "@/lib/payments/counter";
import { updateCounterMethods } from "@/server/actions/admin-walk-in";
import { updateBuyShipFeeRule, updateKycThreshold } from "@/server/actions/admin-buy-ship";

const control = "mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm";
const minor = (v: string) => Math.round(Number(v.replace(/,/g, "")) * 100);

function useSave() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const save = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  return { pending, msg, save };
}

export function FeeRuleForm({ currency, percentBps, minFeeMinor, flatFeeMinor, placeholder }: { currency: "NGN" | "GHS"; percentBps: number; minFeeMinor: number; flatFeeMinor: number; placeholder: boolean }) {
  const { pending, msg, save } = useSave();
  const [v, setV] = React.useState({ percent: String(percentBps / 100), min: (minFeeMinor / 100).toFixed(2), flat: (flatFeeMinor / 100).toFixed(2), confirmed: !placeholder });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save(() => updateBuyShipFeeRule({ currency, percentBps: Math.round(Number(v.percent) * 100), minFeeMinor: minor(v.min), flatFeeMinor: minor(v.flat), confirmed: v.confirmed }));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">Percent of item cost<input inputMode="decimal" value={v.percent} onChange={(e) => setV({ ...v, percent: e.target.value })} className={control} /></label>
        <label className="text-sm font-medium">Minimum fee ({currency})<input inputMode="decimal" value={v.min} onChange={(e) => setV({ ...v, min: e.target.value })} className={control} /></label>
        <label className="text-sm font-medium">Flat fee ({currency})<input inputMode="decimal" value={v.flat} onChange={(e) => setV({ ...v, flat: e.target.value })} className={control} /></label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={v.confirmed} onChange={(e) => setV({ ...v, confirmed: e.target.checked })} className="mt-0.5 size-4" />
        These figures are confirmed by JMS management (unlocks quoting and shows the fee to customers).
      </label>
      <button disabled={pending} className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60">Save {currency} fee rule</button>
      {msg ? <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p> : null}
    </form>
  );
}

export function ThresholdForm({ currency, thresholdMinor, placeholder }: { currency: "NGN" | "GHS"; thresholdMinor: number; placeholder: boolean }) {
  const { pending, msg, save } = useSave();
  const [value, setValue] = React.useState((thresholdMinor / 100).toFixed(2));
  const [confirmed, setConfirmed] = React.useState(!placeholder);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save(() => updateKycThreshold({ currency, thresholdMinor: minor(value), confirmed })); }}>
      <label className="block text-sm font-medium">Identity check above declared value ({currency})<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={control} /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4" />Confirmed by JMS compliance</label>
      <button disabled={pending} className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60">Save {currency} threshold</button>
      {msg ? <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p> : null}
    </form>
  );
}

export function CounterMethodsForm({ accepted }: { accepted: CounterMethod[] }) {
  const { pending, msg, save } = useSave();
  const [chosen, setChosen] = React.useState(accepted);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save(() => updateCounterMethods(chosen)); }}>
      {COUNTER_METHODS.map((m) => (
        <label key={m} className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={chosen.includes(m)} onChange={(e) => setChosen(e.target.checked ? [...chosen, m] : chosen.filter((x) => x !== m))} className="size-4" />
          {COUNTER_METHOD_META[m].label}
        </label>
      ))}
      <button disabled={pending} className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60">Save counter payments</button>
      {msg ? <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p> : null}
    </form>
  );
}
