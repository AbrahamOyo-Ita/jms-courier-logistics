import { Suspense } from "react";
import Link from "next/link";
import { Ban, Bus, TriangleAlert } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { formatTransit, transitWindowByTier } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META, type ServiceTier } from "@/lib/network/types";
import { routesForScope } from "@/lib/services/network-scope";
import { getNetwork } from "@/server/network/repository";
import { listServices, SERVICES } from "@/content/services";
import {
  INDUSTRIES,
  INSURANCE,
  NEEDS,
  PRICING_SUMMARY,
  PROHIBITED_SUMMARY,
  SERVICES_FAQS,
} from "@/content/services/pages";
import { BelowFold } from "@/components/marketing/page/below-fold";
import {
  BlockSection,
  Callout,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SimpleTable,
  Steps,
} from "@/components/marketing/page/blocks";
import { PageHero } from "@/components/marketing/page/page-hero";
import { Button } from "@/components/ui/button";
import { SERVICE_ICONS } from "@/components/marketing/services/icons";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Services",
  eyebrow: "Our services",
  path: "/services",
  description:
    "Every JMS service in one place: local delivery, nationwide delivery across Nigeria, Air Express, Road Freight, Sea Cargo, Buy & Ship and e-commerce fulfilment. Compare modes, pricing and coverage.",
});

const BEST_FOR: Record<ServiceTier, string> = {
  express: "Urgent parcels in the same city or across Nigeria",
  standard: "Everyday parcels at the best domestic price",
  air_express: "Urgent international documents and parcels",
  road: "Heavier cross-border parcels and cartons",
  sea: "Large, heavy cargo that can wait",
};

const MODE_LABEL = {
  bike: "Motorbike",
  van: "Van and fastest available",
  air: "Air",
  road: "Road",
  sea: "Ocean",
} as const;

export default async function ServicesPage() {
  const net = await getNetwork();
  const windows = transitWindowByTier(net);
  const services = listServices();
  const anyPlaceholder = [...windows.values()].some((w) => w.placeholder);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Services", href: "/services" }]}
        eyebrow="Our services"
        title="Send. Ship. Deliver. Anywhere in the world."
        highlight={["Anywhere in the world."]}
        description="Across town, across Nigeria or across borders: JMS moves documents, parcels and cargo by road, air and sea, with one tracking ID from pickup to doorstep."
        image={{
          src: "/images/hero/dusk-cargo-loading-operation.jpg",
          alt: "Ground crew in JMS blue loading cargo into a freighter aircraft at dusk",
        }}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "#all-services", label: "Browse services" },
        ]}
      />

      {/* 2. Service categories */}
      <Suspense fallback={<BelowFold />}>
        <FeatureGrid
          id="all-services"
          tone="white"
          eyebrow="All services"
          title="One partner for every kind of delivery."
          highlight={["every kind of delivery."]}
          description={brand.lines.reach}
          columns={4}
          items={services
            .map((s) => ({
              icon: SERVICE_ICONS[s.icon],
              title: s.name,
              body: s.summary,
              href: `/services/${s.slug}`,
              tag: routesForScope(net, s.network.scope).length ? undefined : "Coming soon",
            }))
            .concat({
              icon: Bus,
              title: "Passenger Transport",
              body: "JMS Logistics & Transport: bus, boat and flight tickets, paid from your JMS wallet.",
              href: "/services/passenger-transport",
              tag: "New",
            })}
        />
      </Suspense>

      {/* 3. Choose by need */}
      <Suspense>
        <BlockSection
          id="by-need"
          eyebrow="Choose by need"
          title="Tell us what you're sending. We'll point the way."
          highlight={["point the way."]}
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-5">
            {NEEDS.map((n) => {
              const Icon = SERVICE_ICONS[n.icon];
              return (
                <li key={n.title} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                    <Icon aria-hidden className="size-6" />
                  </span>
                  <h3 className="font-display text-xl font-bold text-slate-900">{n.title}</h3>
                  <p className="leading-relaxed text-slate-600">{n.body}</p>
                  <ul className="mt-auto flex flex-wrap gap-2" aria-label={`Services for ${n.title.toLowerCase()}`}>
                    {n.services.map((slug) => (
                      <li key={slug}>
                        <Link
                          href={`/services/${slug}`}
                          className="inline-flex min-h-9 items-center rounded-full border border-slate-200 px-3 text-sm font-medium text-blue-700 hover:border-blue-500/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                        >
                          {SERVICES[slug].name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 4. Transit mode comparison */}
      <Suspense>
        <BlockSection
          id="modes"
          tone="white"
          eyebrow="Transit mode comparison"
          title="Road, air or sea: compare before you choose."
          highlight={["compare before you choose."]}
          description="Delivery windows come from the routes that are live today and cover the fastest to the slowest route on each service level."
        >
          {anyPlaceholder ? (
            <PlaceholderBadge className="w-fit">
              [PLACEHOLDER transit times: awaiting JMS confirmation]
            </PlaceholderBadge>
          ) : null}
          <SimpleTable
            caption="Service levels compared by mode, use, pricing basis and delivery window"
            columns={["Service level", "Mode", "Best for", "Priced on", "Delivery window"]}
            rows={SERVICE_TIERS.map((t) => {
              const meta = TIER_META[t];
              const w = windows.get(t);
              return {
                key: t,
                cells: [
                  meta.label,
                  MODE_LABEL[meta.mode],
                  BEST_FOR[t],
                  meta.volumetricDivisor
                    ? `Chargeable weight (divisor ${meta.volumetricDivisor.toLocaleString("en-NG")})`
                    : "Volume in cubic metres",
                  w ? (
                    <span key="w" className="font-mono text-slate-900">
                      {formatTransit(w.min, w.max)}
                    </span>
                  ) : (
                    <span key="w" className="font-medium text-slate-900">
                      Coming soon
                    </span>
                  ),
                ],
              };
            })}
          />
        </BlockSection>
      </Suspense>

      {/* 5. How pricing works */}
      <Suspense>
        <Steps
          id="pricing-summary"
          eyebrow="How pricing works"
          title="One clear formula for every shipment."
          highlight={["One clear formula"]}
          description="Every price is worked out the same way by the same engine, and every line is shown before you pay."
          steps={PRICING_SUMMARY.slice(0, 4)}
          footer={
            <div className="flex flex-col gap-4">
              <p className="text-slate-600">
                International shipments add a customs and handling fee. A service fee is always included in the price
                you see.
              </p>
              <Button asChild variant="outline" arrow className="w-fit">
                <Link href="/pricing">Pricing explained</Link>
              </Button>
            </div>
          }
        />
      </Suspense>

      {/* 6. Insurance */}
      <Suspense>
        <FeatureGrid
          id="insurance"
          tone="dark"
          eyebrow="Insurance options"
          title="Extra cover for extra peace of mind."
          highlight={["peace of mind."]}
          description={INSURANCE.intro}
          items={INSURANCE.cards.map((c) => ({ icon: SERVICE_ICONS[c.icon], title: c.title, body: c.body }))}
          footer={
            <div className="flex flex-wrap gap-2">
              {INSURANCE.pending.map((p) => (
                <PlaceholderBadge key={p}>{p}</PlaceholderBadge>
              ))}
            </div>
          }
        />
      </Suspense>

      {/* 7. Prohibited items summary */}
      <Suspense>
        <BlockSection
          id="prohibited"
          eyebrow="Prohibited items"
          title="Checked before you pay, not after."
          highlight={["before you pay"]}
          description="Every item description is screened against our prohibited items list at booking. Some goods are never accepted; others are allowed only on certain services or with documents."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                <Ban aria-hidden className="size-5 text-[#a51b1b]" />
                Never accepted
              </h3>
              <ul className="flex flex-col gap-2 text-slate-700">
                {PROHIBITED_SUMMARY.never.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-danger" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                <TriangleAlert aria-hidden className="size-5 text-[#8a4b00]" />
                Restricted: check first
              </h3>
              <ul className="flex flex-col gap-2 text-slate-700">
                {PROHIBITED_SUMMARY.restricted.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-warning" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Callout title="This is a summary">
            The{" "}
            <Link
              href="/legal/prohibited-items"
              className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
            >
              full prohibited items list
            </Link>{" "}
            is the one our screening uses. Rules can differ by route and by mode.{" "}
            <PlaceholderBadge>[PLACEHOLDER: JMS to confirm the prohibited and restricted items list]</PlaceholderBadge>
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 8. Industries */}
      <Suspense>
        <FeatureGrid
          id="industries"
          tone="white"
          eyebrow="Industries served"
          title="Built for the way you sell and send."
          highlight={["sell and send."]}
          items={INDUSTRIES.map((i) => ({ icon: SERVICE_ICONS[i.icon], title: i.title, body: i.body }))}
          footer={
            <Button asChild variant="primary" arrow className="w-fit">
              <Link href="/business">Business solutions</Link>
            </Button>
          }
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          tone="light"
          id="faq"
          eyebrow="FAQ"
          title="Questions about our services."
          highlight={["our services."]}
          faqs={SERVICES_FAQS}
        />
      </Suspense>

      {/* 10. CTA */}
      <CtaBand
        id="services-cta"
        title="Not sure which service? Let the quote decide."
        highlight="Let the quote decide."
        body="Enter where it's going and how big it is. We'll show every option with its price and delivery window."
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/contact", label: "Talk to us" },
        ]}
      />
    </main>
  );
}
