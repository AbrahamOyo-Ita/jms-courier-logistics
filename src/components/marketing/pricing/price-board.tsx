import * as React from "react";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatTransit } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META } from "@/lib/network/types";
import { formatMoney } from "@/lib/pricing/engine";
import type { SamplePrice } from "@/lib/services/sample-prices";

/**
 * Real prices, one row for each route and one column for each service, so a visitor compares
 * speed and cost by looking across. On phones every route is a card. Staff choose the routes
 * and the box at /admin/pricing; the figures come from each route's own rate card.
 */
export function PriceBoard({ prices, caption }: { prices: SamplePrice[]; caption: string }) {
  const routes = new Map<string, SamplePrice[]>();
  for (const p of prices) {
    const key = `${p.originName}>${p.destinationName}`;
    routes.set(key, [...(routes.get(key) ?? []), p]);
  }
  const tiers = SERVICE_TIERS.filter((t) => prices.some((p) => p.tier === t));
  const cheapest = (row: SamplePrice[]) => row.reduce((a, b) => (b.breakdown.total < a.breakdown.total ? b : a));

  return (
    <div role="table" aria-label={caption} className="overflow-hidden rounded-[28px] bg-white">
      <div role="rowgroup" className="hidden lg:block">
        <div
          role="row"
          className="grid [grid-template-columns:var(--cols)] bg-navy-950 text-white"
          style={columns(tiers.length)}
        >
          <span role="columnheader" className="px-7 py-4 text-sm font-medium text-white/75">
            Route
          </span>
          {tiers.map((t) => (
            <span key={t} role="columnheader" className="px-4 py-4 font-display text-[15px] font-bold">
              {TIER_META[t].label}
            </span>
          ))}
        </div>
      </div>
      <div role="rowgroup" className="flex flex-col">
        {[...routes.values()].map((row) => {
          const first = row[0]!;
          const local = first.originName === first.destinationName;
          const best = row.length > 1 ? cheapest(row).key : null;
          return (
            <div
              role="row"
              key={first.key}
              className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-2 border-t border-slate-900/8 px-5 py-5 first:border-t-0 lg:[grid-template-columns:var(--cols)] lg:gap-0 lg:p-0"
              style={columns(tiers.length)}
            >
              <span
                role="rowheader"
                className="flex items-center gap-3 font-display text-lg font-bold tracking-[-0.01em] text-slate-900 lg:px-7 lg:py-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-blue-700">
                  <MapPin aria-hidden className="size-5" />
                </span>
                {local ? (
                  `Within ${first.originName}`
                ) : (
                  <span className="flex flex-wrap items-center gap-x-2">
                    {first.originName}
                    <ArrowRight aria-hidden className="size-4 text-blue-700" />
                    <span className="sr-only">to</span>
                    {first.destinationName}
                  </span>
                )}
              </span>
              {tiers.map((t) => {
                const p = row.find((r) => r.tier === t);
                return (
                  <span
                    role="cell"
                    key={t}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-2xl px-4 py-3 lg:my-2 lg:mr-2 lg:flex-col lg:items-start lg:justify-center lg:gap-0.5",
                      !p && "max-lg:hidden",
                      p && (p.key === best ? "bg-gold-100" : "bg-slate-50 lg:bg-transparent"),
                    )}
                  >
                    {p ? (
                      <>
                        <span className="flex flex-col lg:hidden">
                          <span className="font-semibold text-slate-900">{p.tierLabel}</span>
                          <Window p={p} />
                        </span>
                        <span className="font-display text-xl font-extrabold tracking-[-0.02em] text-slate-900 tabular-nums">
                          {formatMoney(p.breakdown.total, p.breakdown.currency)}
                        </span>
                        <span className="hidden lg:block">
                          <Window p={p} />
                        </span>
                      </>
                    ) : (
                      <Link
                        href="/contact"
                        className="rounded text-sm text-slate-600 outline-none hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        Ask us
                      </Link>
                    )}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const columns = (tiers: number) =>
  ({ "--cols": `minmax(0,1.5fr) repeat(${tiers},minmax(0,1fr))` }) as React.CSSProperties;

function Window({ p }: { p: SamplePrice }) {
  return (
    <span className="text-sm text-slate-600">
      {formatTransit(p.transitDaysMin, p.transitDaysMax)}
      {p.international ? " + customs" : ""}
    </span>
  );
}
