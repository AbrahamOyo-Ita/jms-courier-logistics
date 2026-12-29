import type { Metadata } from "next";
import Link from "next/link";
import { PackageOpen, PackagePlus, Upload, Wallet } from "lucide-react";

import { Gauge, PillBars } from "@/components/dashboard/charts";
import { DashAction, DashCard, DashHead, DashSection, Quiet, StatRail } from "@/components/dashboard/kit";
import { ShipmentTable } from "@/components/dashboard/shipment-table";
import { PortalHome } from "@/components/portal/portal-home";
import { formatMoney } from "@/lib/pricing/engine";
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
          description:
            "Your shipments, spend and delivery performance will show here once your business account is set up.",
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
      .select("id,tracking_id,status,origin_city_id,destination_city_id,created_at,eta")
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

  const billing = ctx.can("view_billing");
  const volume = months.map((m, i) => ({
    label: monthLabel(m),
    value: (analytics?.monthly ?? []).filter((x) => x.month === m).reduce((n, x) => n + x.shipments, 0),
    current: i === months.length - 1,
  }));

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-8">
      <DashHead
        title={ctx.org.name}
        description="Your shipments, spend and delivery record at a glance."
        actions={
          ctx.can("create_shipments") ? (
            <>
              <DashAction href="/biz/bulk" icon={Upload}>
                Bulk upload
              </DashAction>
              <DashAction href="/biz/shipments/new" icon={PackagePlus} tone="primary">
                New shipment
              </DashAction>
            </>
          ) : null
        }
      />
      {!analytics ? (
        <p role="status" className="rounded-2xl bg-gold-100 px-5 py-4 text-sm text-[#6b3f00]">
          Performance figures didn&apos;t load. Your shipments and payments are not affected.
        </p>
      ) : null}
      <StatRail
        stats={[
          {
            label: "On the move",
            value: inTransit ?? "–",
            note: "Booked and not yet delivered",
            href: "/biz/shipments",
          },
          {
            label: "This month",
            value: analytics ? (thisMonth?.shipments ?? 0) : "–",
            note: `${totalShipments} in the last 6 months`,
            href: "/biz/analytics",
          },
          {
            label: "Spend this month",
            value:
              billing && analytics ? (
                <span className="text-2xl">
                  {formatMoney(thisMonth?.spendMinor ?? 0, ctx.currency, { compact: true })}
                </span>
              ) : (
                "–"
              ),
            note: billing ? "Leaves out cancelled shipments" : "Needs billing access",
            href: billing ? "/biz/wallet" : undefined,
          },
          {
            label: "Delivered",
            value: analytics ? delivered : "–",
            note: "In the last 6 months",
            href: "/biz/shipments",
          },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <DashCard
          title="Shipments per month"
          tone="tile"
          href="/biz/analytics"
          hrefLabel="Open analytics"
          className="lg:col-span-2 xl:col-span-1"
        >
          <PillBars label="Shipments per month" data={volume} />
        </DashCard>
        <DashCard title="Delivered on time" href="/biz/analytics" hrefLabel="Open analytics">
          <Gauge
            good={onTime}
            bad={Math.max(0, delivered - onTime)}
            goodLabel="on time"
            badLabel="late"
            emptyLabel="Shows after your first delivery"
          />
        </DashCard>
        <DashCard title="Business wallet" tone="ink" href={billing ? "/biz/wallet" : undefined} hrefLabel="Open wallet">
          {balances ? (
            <div className="flex h-full min-h-40 flex-col justify-end">
              <p className="text-sm text-white/80">Balance</p>
              <p className="mt-1 font-display text-3xl font-bold tracking-tight tabular-nums">
                {formatMoney(balances.balanceMinor, ctx.currency)}
              </p>
              {balances.creditLimitMinor > 0 ? (
                <p className="mt-2 text-sm text-white/80">
                  {formatMoney(balances.creditAvailableMinor, ctx.currency)} credit left of{" "}
                  {formatMoney(balances.creditLimitMinor, ctx.currency)}
                </p>
              ) : null}
              <Link
                href="/biz/wallet"
                className="mt-5 inline-flex h-11 w-fit items-center rounded-full bg-gold-500 px-5 text-sm font-bold text-navy-950 transition-colors hover:bg-gold-400"
              >
                Top up
              </Link>
            </div>
          ) : (
            <p className="flex h-full min-h-40 items-end text-sm text-white/85">
              {billing
                ? "The balance didn't load. Refresh the page to try again."
                : "Ask your account owner for billing access to see the wallet."}
            </p>
          )}
        </DashCard>
      </div>
      <DashSection title="Latest bookings">
        <DashCard title="Recent shipments" tone="tile" href="/biz/shipments" hrefLabel="Open all shipments">
          {recent?.length ? (
            <ShipmentTable rows={recent} base="/biz/shipments" />
          ) : (
            <Quiet icon={PackageOpen} title="No shipments yet">
              Book one shipment, or upload a file of orders to get started.
            </Quiet>
          )}
        </DashCard>
      </DashSection>
    </div>
  );
}
