import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, PackagePlus, Upload, Wallet } from "lucide-react";

import { BarColumns, BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { PortalHome } from "@/components/portal/portal-home";
import { StatusPill } from "@/components/ui/status-pill";
import { formatMoney } from "@/lib/pricing/engine";
import { isShipmentStatus } from "@/lib/tracking/statuses";
import { userDb } from "@/server/db";
import { getMerchantAnalytics, lastMonths, monthLabel } from "@/server/merchant/analytics";
import { getAccountBalances } from "@/server/merchant/booking";
import { getMerchantContext } from "@/server/merchant/context";

export const metadata: Metadata = { title: "Business dashboard" };

const ACTIONS = [
  { href: "/biz/shipments/new", label: "New shipment", description: "Book a single delivery.", icon: PackagePlus },
  { href: "/biz/bulk", label: "Bulk upload", description: "Book many orders from a CSV or Excel file.", icon: Upload },
  { href: "/biz/wallet", label: "Business wallet", description: "Top up and see your balance.", icon: Wallet },
];

export default async function BusinessHome() {
  const ctx = await getMerchantContext();
  if (!ctx)
    return (
      <PortalHome
        greeting="Business dashboard"
        intro="Book in bulk, pay from your business wallet and track every order."
        actions={ACTIONS}
        empty={{
          title: "No business account linked",
          description: "Your shipments, spend and delivery performance will show here once your business account is set up.",
          cta: { href: "/signup/business", label: "Open a business account" },
        }}
      />
    );
  let analytics: Awaited<ReturnType<typeof getMerchantAnalytics>> | null = null;
  try {
    analytics = await getMerchantAnalytics(ctx.org.id, 6);
  } catch {
    analytics = null;
  }
  const db = await userDb();
  const [{ data: recent }, { count: inTransit }, balances] = await Promise.all([
    db
      .from("shipments")
      .select("id,tracking_id,status,origin_city_id,destination_city_id,client_reference,created_at")
      .eq("organization_id", ctx.org.id)
      .order("created_at", { ascending: false })
      .limit(6),
    db
      .from("shipments")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.org.id)
      .not("status", "in", "(delivered,cancelled,returned_to_sender)"),
    ctx.can("view_billing") ? getAccountBalances(ctx.org.id, ctx.currency).catch(() => null) : Promise.resolve(null),
  ]);
  const months = lastMonths(6);
  const inCurrency = (analytics?.monthly ?? []).filter((m) => m.currency === ctx.currency);
  const byMonth = new Map(inCurrency.map((m) => [m.month, m]));
  const thisMonth = byMonth.get(months.at(-1)!);
  const delivered = inCurrency.reduce((n, m) => n + m.delivered, 0);
  const onTime = inCurrency.reduce((n, m) => n + m.onTime, 0);
  const totalShipments = (analytics?.monthly ?? []).reduce((n, m) => n + m.shipments, 0);

  return (
    <BizPage
      icon={BarChart3}
      eyebrow={ctx.org.name}
      title="Business dashboard"
      description="Shipments, spend and delivery performance for your business, with shortcuts to book and pay."
      actions={
        ctx.can("create_shipments") ? (
          <>
            <Link href="/biz/bulk" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold">
              <Upload className="size-4" aria-hidden /> Bulk upload
            </Link>
            <Link href="/biz/shipments/new" className="inline-flex h-11 items-center gap-2 rounded-full bg-gold-500 px-5 text-sm font-bold text-navy-950">
              <PackagePlus className="size-4" aria-hidden /> New shipment
            </Link>
          </>
        ) : null
      }
    >
      {!analytics ? (
        <p role="status" className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
          Performance figures are unavailable right now. Shipments and payments are unaffected.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Shipments this month" value={thisMonth?.shipments ?? 0} note={`${totalShipments} in the last 6 months`} />
        <Kpi
          label="Spend this month"
          value={ctx.can("view_billing") ? formatMoney(thisMonth?.spendMinor ?? 0, ctx.currency) : "—"}
          note={ctx.can("view_billing") ? "Excludes cancelled shipments" : "Needs billing access"}
        />
        <Kpi
          label="On-time delivery"
          value={delivered ? `${Math.round((onTime / delivered) * 100)}%` : "—"}
          note={delivered ? `${onTime} of ${delivered} delivered by the estimate` : "Shows once shipments are delivered"}
          tone={delivered && onTime / delivered >= 0.9 ? "good" : "default"}
        />
        <Kpi label="In the network" value={inTransit ?? 0} note="Booked and not yet delivered" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <Panel title="Monthly volume" description="Shipments booked per month." id="volume" action={<Link href="/biz/analytics" className="text-sm font-semibold text-blue-700">Full analytics</Link>}>
          <BarColumns
            label="Shipments per month"
            data={months.map((m) => ({
              label: monthLabel(m),
              value: (analytics?.monthly ?? []).filter((x) => x.month === m).reduce((n, x) => n + x.shipments, 0),
            }))}
          />
        </Panel>
        <Panel title="Account" description="Wallet and credit for bookings and the API." id="account">
          {balances ? (
            <dl className="space-y-4">
              <div>
                <dt className="text-xs font-semibold text-muted-foreground uppercase">Wallet balance</dt>
                <dd className="font-display text-3xl font-bold tabular-nums">{formatMoney(balances.balanceMinor, ctx.currency)}</dd>
              </div>
              {balances.creditLimitMinor > 0 ? (
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground uppercase">Credit available</dt>
                  <dd className="font-display text-xl font-bold tabular-nums">
                    {formatMoney(balances.creditAvailableMinor, ctx.currency)}{" "}
                    <span className="text-sm font-medium text-muted-foreground">of {formatMoney(balances.creditLimitMinor, ctx.currency)}</span>
                  </dd>
                </div>
              ) : null}
              <Link href="/biz/wallet" className="inline-flex h-10 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white">
                Top up or view history
              </Link>
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">Ask your account owner for billing access to see the wallet.</p>
          )}
        </Panel>
      </div>

      <Panel title="Recent shipments" id="recent" action={<Link href="/biz/shipments" className="text-sm font-semibold text-blue-700">All shipments</Link>}>
        {recent?.length ? (
          <ul className="divide-y">
            {recent.map((s) => (
              <li key={s.id}>
                <Link href={`/biz/shipments/${s.id}`} className="flex flex-wrap items-center gap-3 py-3 hover:text-blue-700">
                  <span className="font-mono text-sm font-bold">{s.tracking_id}</span>
                  <span className="text-sm text-muted-foreground">
                    {s.origin_city_id} → {s.destination_city_id}
                    {s.client_reference ? ` · ${s.client_reference}` : ""}
                  </span>
                  <span className="ml-auto">{isShipmentStatus(s.status) ? <StatusPill status={s.status} /> : s.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-6 text-center">
            <p className="font-semibold">No shipments yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Book one shipment or upload a file of orders to get started.</p>
          </div>
        )}
      </Panel>
    </BizPage>
  );
}

