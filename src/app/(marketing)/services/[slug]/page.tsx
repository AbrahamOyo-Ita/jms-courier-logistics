import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { siteUrl } from "@/lib/config/brand";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { routesForScope, tiersIn, transitRows } from "@/lib/services/network-scope";
import { priceExample } from "@/lib/services/sample-prices";
import { serviceJsonLd } from "@/lib/services/json-ld";
import { getNetwork } from "@/server/network/repository";
import { getService, SERVICES } from "@/content/services";
import type { ServiceIconName, ServiceSlug } from "@/content/services/types";
import { Part } from "@/components/marketing/page/part";
import { QuickQuote } from "@/components/marketing/home/quick-quote";
import {
  BlockSection,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SplitFeature,
} from "@/components/marketing/page/blocks";
import { Section } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { PageHero } from "@/components/marketing/page/page-hero";
import { JsonLd } from "@/components/seo/json-ld";
import { SERVICE_ICONS } from "@/components/marketing/services/icons";
import { AudiencePanels } from "@/components/marketing/services/audience-panels";
import { FeatureBoard } from "@/components/marketing/services/feature-board";
import { PackGuide } from "@/components/marketing/services/pack-guide";
import { PendingFees, PriceExample } from "@/components/marketing/services/price-example";
import { Restrictions } from "@/components/marketing/services/restrictions";
import { RouteInterestForm } from "@/components/marketing/services/route-interest-form";
import { StepPath } from "@/components/marketing/services/step-path";
import { TransitTable } from "@/components/marketing/services/transit-table";
import { fill } from "@/lib/cms/fill";
import { pageSeo, pageText, withText } from "@/server/content/page-text";

export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SERVICES).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = getService((await params).slug);
  if (!s) return {};
  return pageSeo(`services/${s.slug}`, {
    title: s.meta.title,
    description: s.meta.description,
    path: `/services/${s.slug}`,
    eyebrow: s.name,
  });
}

/** What rides the arrows between the steps. */
const VEHICLE: Record<ServiceSlug, ServiceIconName> = {
  "air-express": "plane",
  "road-freight": "truck",
  "sea-cargo": "ship",
  "local-delivery": "bike",
  "nationwide-delivery": "truck",
  "buy-and-ship": "package",
  "ecommerce-fulfilment": "package",
};

async function ServicePage({ params }: Props) {
  const s = getService((await params).slug);
  if (!s) notFound();

  const [t, net] = await Promise.all([pageText(`services/${s.slug}`), getNetwork()]);
  const routes = routesForScope(net, s.network.scope);
  const rows = transitRows(net, routes);
  const tiers = tiersIn(routes);
  const example = s.pricing.example ? priceExample(net, s.pricing.example, s.pricing.example.parcel) : null;
  const countryNames = new Map(net.countries.map((c) => [c.code, c.name]));
  const cityCountry = new Map(net.cities.map((c) => [c.id, c.countryCode]));
  const areaServed = [
    ...new Set(
      routes.flatMap((r) => [cityCountry.get(r.originCityId), cityCountry.get(r.destinationCityId)]).filter(Boolean),
    ),
  ].map((code) => countryNames.get(code!) ?? code!);
  const related = s.related.map((slug) => SERVICES[slug]);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd data={serviceJsonLd(siteUrl(), s, areaServed)} />

      {/* 1. Hero */}
      <PageHero
        crumbs={[
          { name: "Services", href: "/services" },
          { name: s.name, href: `/services/${s.slug}` },
        ]}
        title={s.hero.title}
        description={s.hero.description}
        image={s.hero.image}
        actions={
          routes.length
            ? [
                { href: "#your-price", label: "Get a price" },
                { href: "#transit", label: "See transit times" },
              ]
            : [
                { href: "#transit", label: "Register your interest" },
                { href: "/contact", label: "Talk to us" },
              ]
        }
      />

      {/* 2. Overview */}
      <Part first>
        <SplitFeature
          id="overview"
          tone="white"
          label="Overview"
          title={s.overview.title}
          body={
            <>
              {s.overview.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <dl className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 rounded-2xl border border-slate-900/15 bg-slate-50 p-5 text-base sm:grid-cols-2">
                {s.overview.facts.map((f) => (
                  <div key={f.label} className="flex flex-col gap-0.5">
                    <dt className="text-sm text-slate-600">{f.label}</dt>
                    <dd className="font-medium text-slate-900">
                      {f.placeholder ? <PlaceholderBadge>{f.value}</PlaceholderBadge> : f.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          }
          image={s.overview.image}
        />
      </Part>

      {/* 3. Who it is for */}
      <Part>
        <AudiencePanels
          id="who-for"
          label="Who it's for"
          title={fill(t("Who uses {service}."), { service: s.name })}
          items={s.audiences}
        />
      </Part>

      {/* 4. Features */}
      <Part>
        <FeatureBoard
          id="features"
          label="What you get"
          title="Everything included, nothing hidden."
          items={s.features}
        />
      </Part>

      {/* 5. How it works */}
      <Part>
        <StepPath
          id="how-it-works"
          label="How it works"
          title={s.stepsTitle}
          steps={s.steps}
          vehicle={VEHICLE[s.slug]}
        />
      </Part>

      {/* 6. Transit times by route (from active routes) */}
      <Part>
        <BlockSection
          id="transit"
          label="Transit times by route"
          title={
            routes.length ? "Where it goes, and how long it takes." : (s.network.comingSoon?.title ?? "Coming soon.")
          }
          description={routes.length ? s.network.intro : s.network.comingSoon?.body}
        >
          {routes.length ? (
            <>
              <TransitTable
                rows={rows}
                tiers={tiers}
                caption={fill(t("{service} transit times by route"), { service: s.name })}
              />
              <p className="text-sm text-slate-600">
                Only active routes are listed. Need a route that is not here?{" "}
                <Link
                  href="/network"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  See the full network
                </Link>{" "}
                or{" "}
                <Link
                  href="/contact"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  ask us
                </Link>
                .
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              <RouteInterestForm service={s.name} />
              <p className="text-sm text-slate-600">
                Prefer to talk?{" "}
                <Link
                  href="/contact"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  Contact our team
                </Link>
                .
              </p>
            </div>
          )}
        </BlockSection>
      </Part>

      {/* 7. Pricing: how it works on the left, a worked example level with it on the right */}
      <Part>
        <Section id="pricing" labelledBy="pricing-heading" tone="white" className="md:py-16">
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="flex flex-col items-start gap-6">
              <SectionHeading
                headingId="pricing-heading"
                label="Pricing"
                title={example ? "How it's priced, with a real example." : "How it's priced."}
                layout="stack"
              />
              <div className="flex max-w-[62ch] flex-col gap-4 text-lg leading-relaxed text-slate-600">
                {s.pricing.basis.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild arrow>
                  <Link href="#your-price">Price your shipment</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/pricing">See how pricing works</Link>
                </Button>
              </div>
            </div>
            {example && s.pricing.example ? (
              <PriceExample example={example} label={s.pricing.example.label} />
            ) : s.pricing.pendingFees?.length ? (
              <PendingFees fees={s.pricing.pendingFees} />
            ) : null}
          </div>
        </Section>
      </Part>

      {/* 8. Calculator */}
      <Part>
        <BlockSection
          id="your-price"
          label="Your price"
          title="Price your own shipment."
          description={
            routes.length
              ? `Enter your route and parcel. ${s.name} appears wherever the route offers it.`
              : "This service is not bookable yet, but you can price delivery on any of our live routes."
          }
        >
          <Suspense>
            <QuickQuote options={quoteFormOptions(net)} />
          </Suspense>
        </BlockSection>
      </Part>

      {/* 9. Packaging guidelines */}
      <Part>
        <PackGuide
          id="packaging"
          label="Packaging guidelines"
          title="Pack it right, and it arrives right."
          note="We weigh and measure every parcel at the hub. If it differs from your booking, we tell you the new price before it moves."
          good={s.packaging.do}
          bad={s.packaging.dont}
        />
      </Part>

      {/* 10. Restrictions */}
      <Part>
        <Restrictions
          id="restrictions"
          label="Restrictions"
          title="What can't go, and why."
          description="We check every item description against our prohibited list before you pay, so there are no surprises at the hub."
          items={s.restrictions}
        />
      </Part>

      {/* 11. Related services */}
      <Part>
        <FeatureGrid
          id="related"
          tone="white"
          label="Related services"
          title="Other ways to send."
          items={related.map((r) => ({
            icon: SERVICE_ICONS[r.icon],
            title: r.name,
            body: r.summary,
            href: `/services/${r.slug}`,
          }))}
        />
      </Part>

      {/* 12. FAQ */}
      <Part>
        <FaqSection
          tone="light"
          id="faq"
          label="FAQ"
          title={fill(t("{service} questions, answered."), { service: s.name })}
          faqs={s.faqs}
        />
      </Part>

      {/* 13. CTA */}
      <CtaBand
        id="service-cta"
        title={s.cta.title}
        body={s.cta.body}
        actions={
          routes.length
            ? [
                { href: "/ship", label: "Get a quote" },
                { href: "/services", label: "All services" },
              ]
            : [
                { href: "#transit", label: "Register your interest" },
                { href: "/contact", label: "Talk to us" },
              ]
        }
      />
    </main>
  );
}

export default withText(async ({ params }) => `services/${(await params).slug}`, ServicePage);
