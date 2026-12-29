import { formatKg, formatMoney } from "@/lib/pricing/engine";
import { formatTransit } from "@/lib/network/serviceability";
import type { SamplePrice } from "@/lib/services/sample-prices";
import { PlaceholderBadge } from "@/components/marketing/page/blocks";

/** A worked price computed by the pricing engine, with every line of the breakdown. */
export function PriceExample({ example, label }: { example: SamplePrice; label: string }) {
  const b = example.breakdown;
  return (
    <figure className="flex flex-col gap-5 rounded-[24px] border border-slate-100 bg-white p-6 shadow-soft">
      <figcaption className="flex flex-col gap-2">
        <span className="text-sm font-semibold tracking-[0.12em] text-blue-700 uppercase">Worked example</span>
        <span className="font-display text-lg font-bold text-slate-900">{label}</span>
        <span className="text-sm text-slate-600">
          {example.tierLabel} · {formatTransit(example.transitDaysMin, example.transitDaysMax)}
          {example.international ? " plus customs clearance" : ""} · charged on {formatKg(b.chargeableGrams)}
        </span>
        {example.placeholder ? (
          <PlaceholderBadge className="w-fit">[PLACEHOLDER rates: awaiting JMS rate cards]</PlaceholderBadge>
        ) : null}
      </figcaption>
      <dl className="flex flex-col divide-y divide-slate-100 border-y border-slate-100">
        {b.lines.map((l) => (
          <div key={l.code} className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-600">{l.label}</dt>
            <dd className="font-mono text-slate-900">{formatMoney(l.amount, b.currency)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 py-3">
          <dt className="font-semibold text-slate-900">Total</dt>
          <dd className="font-mono text-xl font-semibold text-blue-700">{formatMoney(b.total, b.currency)}</dd>
        </div>
      </dl>
      <p className="text-xs text-slate-600">
        Computed by the same pricing engine used at checkout. The final price is confirmed when the parcel is weighed at
        the hub.{example.international ? " Duties and taxes are not included." : ""}
      </p>
    </figure>
  );
}
