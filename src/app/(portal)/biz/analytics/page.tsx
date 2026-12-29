import type { Metadata } from "next";
import { BarChart3, Download } from "lucide-react";

import { PillBars } from "@/components/dashboard/charts";
import { BizPage, Kpi, NoBusiness, Panel } from "@/components/biz/biz-shell";
import { formatMoney } from "@/lib/pricing/engine";
import { getMerchantContext } from "@/server/merchant/context";
import { getMerchantAnalytics, lastMonths, monthLabel } from "@/server/merchant/analytics";
import { getNetwork } from "@/server/network/repository";

export const metadata: Metadata = { title: "Analytics" };

const RANGES = [3, 6, 12] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ months?: string }> }) {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  const requested = Number((await searchParams).months);
  const months = (RANGES as readonly number[]).includes(requested) ? requested : 12;
  const [{ monthly, top }, net] = await Promise.all([getMerchantAnalytics(ctx.org.id, months), getNetwork()]);
  const names = new Map(net.cities.map((c) => [c.id, c.name]));
  const keys = lastMonths(months);
  const currencies = [...new Set(monthly.map((m) => m.currency))];
  const byMonth = (key: string) => monthly.filter((m) => m.month.slice(0, 10) === key);
  const totals = monthly.reduce(
    (t, m) => ({
      shipments: t.shipments + m.shipments,
      delivered: t.delivered + m.delivered,
      onTime: t.onTime + m.onTime,
    }),
    { shipments: 0, delivered: 0, onTime: 0 },
  );
  const spendBy = (cur: string) => monthly.filter((m) => m.currency === cur).reduce((n, m) => n + m.spendMinor, 0);
  const onTimeRate = totals.delivered ? Math.round((totals.onTime / totals.delivered) * 1000) / 10 : null;
  const mainCurrency = currencies.includes(ctx.currency) || !currencies.length ? ctx.currency : currencies[0]!;

  return (
    <BizPage
      icon={BarChart3}
      eyebrow="Insights"
      title="Analytics"
      description="Volume, spend and delivery performance for your business account. On time means delivered on or before the promised date."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Period" className="flex rounded-xl border bg-card p-1">
            {RANGES.map((r) => (
              <a
                key={r}
                href={`/biz/analytics?months=${r}`}
                aria-current={r === months ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${r === months ? "bg-blue-700 text-white" : "text-slate-700 dark:text-foreground hover:bg-slate-100"}`}
              >
                {r} months
              </a>
            ))}
          </nav>
          <a
            href={`/api/biz/analytics?months=${months}`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-slate-50"
          >
            <Download className="size-4" aria-hidden /> Export CSV
          </a>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Shipments" value={totals.shipments.toLocaleString("en-GB")} note={`Last ${months} months`} />
        <Kpi label="Delivered" value={totals.delivered.toLocaleString("en-GB")} />
        <Kpi
          label="On-time rate"
          value={onTimeRate === null ? "—" : `${onTimeRate}%`}
          tone={onTimeRate === null ? "default" : onTimeRate >= 90 ? "good" : "warn"}
          note={
            onTimeRate === null
              ? "Shows once shipments are delivered"
              : `${totals.onTime} of ${totals.delivered} on time`
          }
        />
        <Kpi
          label="Spend"
          value={
            currencies.length
              ? currencies.map((c) => formatMoney(spendBy(c), c)).join(" · ")
              : formatMoney(0, ctx.currency)
          }
          note="Paid shipments, excluding refunds"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Monthly volume" description="Shipments booked each month.">
          <PillBars
            label="Shipments per month"
            data={keys.map((k, i) => ({
              label: monthLabel(k),
              value: byMonth(k).reduce((n, m) => n + m.shipments, 0),
              current: i === keys.length - 1,
            }))}
          />
        </Panel>
        <Panel title={`Monthly spend (${mainCurrency})`} description="What you paid for shipments booked each month.">
          <PillBars
            label={`Spend per month in ${mainCurrency}`}
            data={keys.map((k, i) => {
              const spend = byMonth(k)
                .filter((m) => m.currency === mainCurrency)
                .reduce((n, m) => n + m.spendMinor, 0);
              return {
                label: monthLabel(k),
                value: spend,
                display: formatMoney(spend, mainCurrency, { compact: true }),
                current: i === keys.length - 1,
              };
            })}
          />
        </Panel>
      </div>
      <Panel title="Month by month">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                <th scope="col" className="py-2 font-semibold">
                  Month
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Shipments
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Spend
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Delivered
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  On time
                </th>
              </tr>
            </thead>
            <tbody>
              {[...keys].reverse().map((k) => {
                const rows = byMonth(k);
                const delivered = rows.reduce((n, m) => n + m.delivered, 0);
                const onTime = rows.reduce((n, m) => n + m.onTime, 0);
                return (
                  <tr key={k} className="border-b last:border-0">
                    <th scope="row" className="py-2.5 text-left font-medium">
                      {new Date(`${k}T00:00:00Z`).toLocaleDateString("en-GB", {
                        month: "long",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </th>
                    <td className="py-2.5 text-right font-mono">{rows.reduce((n, m) => n + m.shipments, 0)}</td>
                    <td className="py-2.5 text-right font-mono">
                      {rows.length ? rows.map((m) => formatMoney(m.spendMinor, m.currency)).join(" · ") : "—"}
                    </td>
                    <td className="py-2.5 text-right font-mono">{delivered}</td>
                    <td className="py-2.5 text-right font-mono">
                      {delivered ? `${Math.round((onTime / delivered) * 1000) / 10}%` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Top routes" description="Your busiest lanes in this period.">
        {top.length ? (
          <ol className="divide-y">
            {top.map((r, i) => (
              <li
                key={`${r.origin}-${r.destination}-${r.currency}`}
                className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
              >
                <span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs font-bold">
                  {i + 1}
                </span>
                <span className="font-medium">
                  {names.get(r.origin) ?? "Unknown city"} → {names.get(r.destination) ?? "Unknown city"}
                </span>
                <span className="ml-auto text-muted-foreground">{r.shipments} shipments</span>
                <span className="w-32 text-right font-mono">{formatMoney(r.spendMinor, r.currency)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Book a few shipments and your busiest routes will show here.</p>
        )}
      </Panel>
    </BizPage>
  );
}
