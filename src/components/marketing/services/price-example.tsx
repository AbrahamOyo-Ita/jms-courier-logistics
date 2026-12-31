import { formatKg, formatMoney } from "@/lib/pricing/engine";
import { formatTransit } from "@/lib/network/serviceability";
import type { SamplePrice } from "@/lib/services/sample-prices";
import { PlaceholderBadge } from "@/components/marketing/page/blocks";

/** A worked price computed by the pricing engine, with every line of the breakdown. */
export function PriceExample({ example, label }: { example: SamplePrice; label: string }) {
  const b = example.breakdown;
  return (
    <figure className="flex flex-col gap-5 rounded-[28px] bg-slate-50 p-6 md:p-8 lg:rounded-[32px]">
      <figcaption className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-blue-700">Worked example</span>
        <span className="font-display text-xl font-bold tracking-[-0.02em] text-slate-900 md:text-2xl">{label}</span>
        <span className="text-sm text-slate-600">
          {example.tierLabel} · {formatTransit(example.transitDaysMin, example.transitDaysMax)}
          {example.international ? " plus customs clearance" : ""} · charged on {formatKg(b.chargeableGrams)}
        </span>
        {example.placeholder ? (
          <PlaceholderBadge className="w-fit">[PLACEHOLDER rates: awaiting JMS rate cards]</PlaceholderBadge>
        ) : null}
      </figcaption>
      <dl className="flex flex-col divide-y divide-slate-900/12 border-y border-slate-900/12">
        {b.lines.map((l) => (
          <div key={l.code} className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-600">{l.label}</dt>
            <dd className="font-mono text-slate-900">{formatMoney(l.amount, b.currency)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 py-3">
          <dt className="font-semibold text-slate-900">Total</dt>
          <dd className="font-mono text-2xl font-semibold text-blue-700">{formatMoney(b.total, b.currency)}</dd>
        </div>
      </dl>
      <p className="text-xs text-slate-600">
        Computed by the same pricing engine used at checkout. The final price is confirmed when the parcel is weighed at
        the hub.{example.international ? " Duties and taxes are not included." : ""}
      </p>
    </figure>
  );
}

/** Shown in the same place while a service has no confirmed fees. */
export function PendingFees({ fees }: { fees: { label: string; detail: string }[] }) {
  return (
    <div className="flex flex-col gap-5 rounded-[28px] bg-slate-50 p-6 md:p-8 lg:rounded-[32px]">
      <p className="font-display text-xl font-bold tracking-[-0.02em] text-slate-900 md:text-2xl">
        What the price covers
      </p>
      <dl className="flex flex-col divide-y divide-slate-900/12 border-y border-slate-900/12">
        {fees.map((f) => (
          <div key={f.label} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
            <dt className="text-slate-700">{f.label}</dt>
            <dd>
              <PlaceholderBadge>{f.detail}</PlaceholderBadge>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-slate-600">
        We publish every fee before this service opens. No price is shown until it is confirmed.
      </p>
    </div>
  );
}
