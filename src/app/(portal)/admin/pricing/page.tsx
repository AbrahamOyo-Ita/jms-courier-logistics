import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { NotReady } from "@/components/admin/cms/not-ready";
import { PriceExamplesEditor } from "@/components/admin/pricing/price-examples-editor";
import { RoutePrices, type RoutePrice } from "@/components/admin/pricing/route-prices";
import { SERVICE_TIERS, TIER_META, type ServiceTier } from "@/lib/network/types";
import { calculatePrice } from "@/lib/pricing/engine";
import { DEFAULT_PRICE_EXAMPLES } from "@/lib/pricing/examples";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { savedSetting } from "@/server/content/admin-texts";
import { adminDb } from "@/server/db";
import { getNetwork } from "@/server/network/repository";

export const metadata = { title: "Prices on the site" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin", "operations_manager"]);
  const signedIn = session.kind === "user";
  const [net, saved] = await Promise.all([getNetwork(), savedSetting("price_examples")]);
  const examples = saved ?? DEFAULT_PRICE_EXAMPLES;

  const city = new Map(net.cities.map((c) => [c.id, c]));
  const priced = new Map(
    net.routes.map((r) => {
      const international = city.get(r.originCityId)?.countryCode !== city.get(r.destinationCityId)?.countryCode;
      return [r.id, calculatePrice({ card: r.rateCard, parcels: [examples.parcel], international })];
    }),
  );
  let rows: RoutePrice[] = net.routes.map((r) => ({
    id: r.id,
    from: city.get(r.originCityId)?.name ?? r.originCityId,
    to: city.get(r.destinationCityId)?.name ?? r.destinationCityId,
    tier: TIER_META[r.tier].label,
    total: priced.get(r.id)!.total,
    currency: r.rateCard.currency,
  }));
  if (signedIn && saved !== null) {
    // Signed in: every route this person may price, including the ones customers can't see yet.
    const [scope, { data }] = await Promise.all([
      getAdminScope(),
      adminDb().from("routes").select("id,origin_city_id,destination_city_id,service_tier").limit(2000),
    ]);
    const mine = (origin: string) => scope.available && (!scope.originCities || scope.originCities.includes(origin));
    rows = (data ?? [])
      .filter((r) => mine(r.origin_city_id))
      .map((r) => {
        const price = priced.get(r.id);
        return {
          id: r.id,
          from: city.get(r.origin_city_id)?.name ?? r.origin_city_id,
          to: city.get(r.destination_city_id)?.name ?? r.destination_city_id,
          tier: TIER_META[r.service_tier as ServiceTier]?.label ?? r.service_tier,
          total: price?.total ?? null,
          currency: price?.currency ?? "NGN",
        };
      });
  }
  const order = SERVICE_TIERS.map((t) => TIER_META[t].label);
  rows.sort(
    (a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to) || order.indexOf(a.tier) - order.indexOf(b.tier),
  );
  const { actualKg, lengthCm, widthCm, heightCm } = examples.parcel;

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-10">
      <header className="rounded-[28px] bg-navy-900 p-6 text-white sm:p-7">
        <h2 className="font-display text-3xl font-bold tracking-[-0.02em]">Prices on the site</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">
          What customers see on the pricing page and pay when they book. Change a route&apos;s price once and every
          page, quote and booking uses it.
        </p>
      </header>
      {saved === null && <NotReady signedIn={signedIn} />}
      <PriceExamplesEditor net={net} value={examples} canSave={saved !== null && signedIn} />

      <section aria-labelledby="routes" className="space-y-4">
        <div>
          <h3 id="routes" className="font-display text-xl font-bold tracking-[-0.02em]">
            Change what a route costs
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Prices for a {actualKg} kg box, {lengthCm} × {widthCm} × {heightCm} cm.
          </p>
        </div>
        <RoutePrices rows={rows} canEdit={signedIn} />
      </section>

      <section aria-labelledby="other" className="space-y-3">
        <h3 id="other" className="font-display text-xl font-bold tracking-[-0.02em]">
          Other fees and wording
        </h3>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {[
            { href: "/admin/settings/insurance", label: "Insurance", body: "Cover levels and what they cost." },
            { href: "/admin/settings/compliance", label: "Buy & Ship fee", body: "The service fee on purchases." },
            {
              href: "/admin/cms/pages/pricing",
              label: "Wording of the pricing page",
              body: "Headings, answers, photos.",
            },
          ].map((x) => (
            <li key={x.href}>
              <Link
                href={x.href}
                className="group flex h-full items-center gap-3 rounded-2xl border bg-card px-5 py-4 transition-colors hover:border-blue-500/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{x.label}</span>
                  <span className="block text-xs text-muted-foreground">{x.body}</span>
                </span>
                <ArrowRight aria-hidden className="size-4 shrink-0 text-blue-700 dark:text-highlight" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
