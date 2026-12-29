import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { siteUrl } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { routesForScope, tiersIn, transitRows } from "@/lib/services/network-scope";
import { priceExample } from "@/lib/services/sample-prices";
import { serviceJsonLd } from "@/lib/services/json-ld";
import { getNetwork } from "@/server/network/repository";
import { getService, SERVICES, type ServiceContent } from "@/content/services";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { QuickQuote } from "@/components/marketing/home/quick-quote";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { PageHero } from "@/components/marketing/page/page-hero";
import { JsonLd } from "@/components/seo/json-ld";
import { SERVICE_ICONS } from "@/components/marketing/services/icons";
import { PriceExample } from "@/components/marketing/services/price-example";
import { RouteInterestForm } from "@/components/marketing/services/route-interest-form";
import { TransitTable } from "@/components/marketing/services/transit-table";

export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SERVICES).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = getService((await params).slug);
  if (!s) return {};
  return pageMetadata({
    title: s.meta.title,
    description: s.meta.description,
    path: `/services/${s.slug}`,
    eyebrow: s.name,
  });
}

const cards = (items: ServiceContent["features"]) =>
  items.map((i) => ({ icon: SERVICE_ICONS[i.icon], title: i.title, body: i.body }));

export default async function ServicePage({ params }: Props) {
  const s = getService((await params).slug);
  if (!s) notFound();

  const net = await getNetwork();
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
        eyebrow={s.hero.eyebrow}
        title={s.hero.title}
        highlight={s.hero.highlight}
        description={s.hero.description}
        image={s.hero.image}
        actions={
          routes.length
            ? [
                { href: "#pricing", label: "Get a price" },
                { href: "#transit", label: "See transit times" },
              ]
            : [
                { href: "#transit", label: "Register your interest" },
                { href: "/contact", label: "Talk to us" },
              ]
        }
      />

      {/* 2. Overview */}
      <Suspense fallback={<BelowFold />}>
        <SplitFeature
          id="overview"
          tone="white"
          eyebrow="Overview"
          title={s.overview.title}
          highlight={s.overview.highlight}
          body={
            <>
              {s.overview.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <dl className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 rounded-[20px] border border-slate-100 bg-slate-50 p-5 text-base sm:grid-cols-2">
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
      </Suspense>

      {/* 3. Who it is for */}
      <Suspense>
        <FeatureGrid
          id="who-for"
          eyebrow="Who it's for"
          title={`Who uses ${s.name}.`}
          highlight={[s.name]}
          columns={4}
          items={cards(s.audiences)}
        />
      </Suspense>

      {/* 4. Features */}
      <Suspense>
        <FeatureGrid
          id="features"
          tone="dark"
          eyebrow="What you get"
          title="Everything included, nothing hidden."
          highlight={["nothing hidden."]}
          items={cards(s.features)}
        />
      </Suspense>

      {/* 5. How it works */}
      <Suspense>
        <Steps
          id="how-it-works"
          eyebrow="How it works"
          title="Four steps, start to finish."
          highlight={["start to finish."]}
          steps={s.steps}
        />
      </Suspense>

      {/* 6. Transit times by route (from active routes) */}
      <Suspense>
        <BlockSection
          id="transit"
          tone="white"
          eyebrow="Transit times by route"
          title={
            routes.length ? "Where it goes, and how long it takes." : (s.network.comingSoon?.title ?? "Coming soon.")
          }
          highlight={routes.length ? ["how long it takes."] : []}
          description={routes.length ? s.network.intro : s.network.comingSoon?.body}
        >
          {routes.length ? (
            <>
              <TransitTable rows={rows} tiers={tiers} caption={`${s.name} transit times by route`} />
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
      </Suspense>

      {/* 7. Pricing example with calculator */}
      <Suspense>
        <BlockSection
          id="pricing"
          eyebrow="Pricing"
          title="How it's priced, with a real example."
          highlight={["a real example."]}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 lg:gap-10">
            <div className="flex flex-col gap-4 text-lg leading-relaxed text-slate-600">
              {s.pricing.basis.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="text-base">
                <Link
                  href="/pricing"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  See how pricing works
                </Link>
              </p>
            </div>
            {example && s.pricing.example ? (
              <PriceExample example={example} label={s.pricing.example.label} />
            ) : s.pricing.pendingFees?.length ? (
              <div className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                <p className="font-display text-lg font-bold text-slate-900">Fees to be confirmed</p>
                <dl className="flex flex-col divide-y divide-slate-100 border-y border-slate-100">
                  {s.pricing.pendingFees.map((f) => (
                    <div
                      key={f.label}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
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
            ) : null}
          </div>
          <div className="rounded-[28px] bg-white p-5 md:p-8">
            <h3 className="mb-2 font-display text-xl font-bold text-slate-900">Price your own shipment</h3>
            <p className="mb-6 text-slate-600">
              {routes.length
                ? `Enter your route and parcel. ${s.name} appears wherever the route offers it.`
                : "This service is not bookable yet, but you can price delivery on any of our live routes."}
            </p>
            <Suspense>
              <QuickQuote options={quoteFormOptions(net)} />
            </Suspense>
          </div>
        </BlockSection>
      </Suspense>

      {/* 8. Packaging guidelines */}
      <Suspense>
        <ChecklistColumns
          id="packaging"
          tone="white"
          eyebrow="Packaging guidelines"
          title="Pack it right, and it arrives right."
          highlight={["arrives right."]}
          columns={[
            { title: "Do", items: s.packaging.do, kind: "do" },
            { title: "Don't", items: s.packaging.dont, kind: "dont" },
          ]}
          footer={
            <p className="text-slate-600">
              Every parcel is weighed and measured at the hub. If it differs from the booking, we tell you the new price
              before it moves.
            </p>
          }
        />
      </Suspense>

      {/* 9. Restrictions */}
      <Suspense>
        <BlockSection
          id="restrictions"
          eyebrow="Restrictions"
          title="What can't go, and why."
          highlight={["and why."]}
          description="Every item description is screened against our prohibited items list before you pay, so there are no surprises at the hub."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
            {s.restrictions.map((r) => (
              <li key={r} className="flex gap-3 rounded-[20px] border border-slate-100 bg-white p-5 text-slate-700">
                <span
                  aria-hidden
                  className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-danger/10 text-xs font-bold text-[#a51b1b]"
                >
                  !
                </span>
                {r}
              </li>
            ))}
          </ul>
          <Callout title="Read the full list">
            The{" "}
            <Link
              href="/legal/prohibited-items"
              className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
            >
              prohibited items page
            </Link>{" "}
            lists everything we cannot carry. If you are unsure about an item, ask us before you book.
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 10. Related services */}
      <Suspense>
        <FeatureGrid
          id="related"
          tone="white"
          eyebrow="Related services"
          title="Other ways to send."
          highlight={["send."]}
          items={related.map((r) => ({
            icon: SERVICE_ICONS[r.icon],
            title: r.name,
            body: r.summary,
            href: `/services/${r.slug}`,
          }))}
        />
      </Suspense>

      {/* 11. FAQ */}
      <Suspense>
        <FaqSection
          tone="light"
          id="faq"
          eyebrow="FAQ"
          title={`${s.name} questions, answered.`}
          highlight={["answered."]}
          faqs={s.faqs}
        />
      </Suspense>

      {/* 12. CTA */}
      <CtaBand
        id="service-cta"
        title={s.cta.title}
        highlight={s.cta.highlight}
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
