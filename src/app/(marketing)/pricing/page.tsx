import { Suspense } from "react";
import { WhenKnown } from "@/components/marketing/placeholder-values";
import Link from "next/link";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { formatKg, formatMoney, volumetricGrams } from "@/lib/pricing/engine";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { formatTransit } from "@/lib/network/serviceability";
import { samplePrices, type SampleRoute } from "@/lib/services/sample-prices";
import { divisorGroups } from "@/lib/services/volumetric";
import { getNetwork } from "@/server/network/repository";
import { INSURANCE, PRICING_FAQS, PRICING_SUMMARY } from "@/content/services/pages";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { QuickQuote } from "@/components/marketing/home/quick-quote";
import {
  BlockSection,
  Callout,
  CtaBand,
  FaqSection,
  PlaceholderBadge,
  SimpleTable,
  SplitFeature,
} from "@/components/marketing/page/blocks";
import { PageHero } from "@/components/marketing/page/page-hero";
import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { VolumetricCalculator } from "@/components/marketing/services/volumetric-calculator";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Pricing",
  eyebrow: "How pricing works",
  path: "/pricing",
  description:
    "How JMS prices every shipment: base rate, chargeable weight, route rate, fuel surcharge, customs handling and service fee. Try the volumetric calculator and see prices by route.",
});

/** Routes used for the sample table: one of each kind of route on the live network. */
const SAMPLE_ROUTES: SampleRoute[] = [
  { originCityId: "calabar", destinationCityId: "calabar" },
  { originCityId: "lagos", destinationCityId: "ibadan" },
  { originCityId: "lagos", destinationCityId: "abuja" },
  { originCityId: "port-harcourt", destinationCityId: "kano" },
  { originCityId: "lagos", destinationCityId: "accra" },
  { originCityId: "accra", destinationCityId: "lagos" },
];
const SAMPLE_PARCEL = { actualKg: 2, lengthCm: 30, widthCm: 20, heightCm: 15 };

export default async function PricingPage() {
  const net = await getNetwork();
  const samples = samplePrices(net, SAMPLE_ROUTES, SAMPLE_PARCEL);
  const groups = divisorGroups();
  const anyPlaceholder = samples.some((s) => s.placeholder);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Pricing", href: "/pricing" }]}
        title="Clear prices, worked out the same way for everyone."
        description="Every JMS price comes from one formula and the rate card for your route. You see every line before you pay: no surprises, no hidden fees."
        image={{
          src: "/images/hero/warehouse-worker-scanning-package.jpg",
          alt: "Hub worker in a high-visibility vest scanning a parcel beside a sorting conveyor",
        }}
        actions={[
          { href: "#calculator", label: "Price a shipment" },
          { href: "#volumetric", label: "Volumetric calculator" },
        ]}
      />

      {/* 2. Formula */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="formula"
          tone="white"
          label="The formula"
          title="Six parts, in plain words."
          description="Each route and service level has its own rate card. The engine applies the same steps to every shipment."
        >
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {PRICING_SUMMARY.map((p, i) => (
              <li key={p.title} className="flex flex-col gap-2 border-t border-slate-900/20 pt-6">
                <span aria-hidden className="font-mono text-sm font-semibold text-blue-700">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-display text-lg font-bold text-slate-900">{p.title}</h3>
                <p className="leading-relaxed text-slate-600">{p.body}</p>
              </li>
            ))}
          </ol>
          <div
            className="overflow-x-auto rounded-3xl bg-navy-900 p-6 text-white md:p-8"
            tabIndex={0}
            role="region"
            aria-label="Pricing formula"
          >
            <pre className="font-mono text-sm leading-7 whitespace-pre text-white/90 md:text-base">
              {`chargeable weight = higher of (actual weight, volumetric weight)
subtotal          = base rate + chargeable weight × rate per kg × route rate
fuel              = subtotal × fuel surcharge %
customs handling  = fixed fee (international only)
total             = (subtotal + fuel + customs handling) × (1 + service fee %)
                    and never less than the route's minimum charge`}
            </pre>
          </div>
          <p className="text-slate-600">
            Sea cargo follows the same steps but uses volume in cubic metres instead of weight. Money is calculated in
            kobo and pesewas and rounded once per line, so totals always add up.
          </p>
        </BlockSection>
      </Suspense>

      {/* 3. Chargeable weight + volumetric calculator */}
      <Suspense>
        <BlockSection
          id="volumetric"
          label="Chargeable weight"
          title="Big, light boxes are charged for their space."
          description="Volumetric weight is length × width × height in centimetres, divided by the service's divisor. We charge whichever is higher: the actual weight or the volumetric weight."
        >
          <VolumetricCalculator groups={groups} />
          <SimpleTable
            caption="Volumetric divisors by service level"
            columns={["Divisor", "Service levels", "Example: 50 × 40 × 30 cm box"]}
            rows={groups.map((g) => ({
              key: String(g.divisor),
              cells: [
                g.divisor.toLocaleString("en-NG"),
                g.labels.join(", "),
                <span key="e" className="font-mono text-slate-900">
                  {formatKg(volumetricGrams(50, 40, 30, g.divisor))} volumetric
                </span>,
              ],
            }))}
          />
          <Callout title="Sea cargo is different">
            Sea Cargo is priced by volume in cubic metres (length × width × height in cm ÷ 1,000,000), not by weight.
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 4. Calculator */}
      <Suspense>
        <Section id="calculator" labelledBy="calculator-heading" tone="blue" className="scroll-mt-28">
          <div className="flex flex-col gap-10">
            <SectionHeading
              tone="dark"
              headingId="calculator-heading"
              label="Price calculator"
              title="Try it on your own shipment."
              description="Only routes we serve today are listed, and every figure comes from the same engine used at checkout."
            />
            <Suspense>
              <QuickQuote options={quoteFormOptions(net)} />
            </Suspense>
          </div>
        </Section>
      </Suspense>

      {/* 5. Sample prices from rate cards */}
      <Suspense>
        <BlockSection
          id="sample-prices"
          label="Prices by route"
          title="What a 2 kg box costs on our routes."
          description={`Prices for a ${SAMPLE_PARCEL.actualKg} kg box measuring ${SAMPLE_PARCEL.lengthCm} × ${SAMPLE_PARCEL.widthCm} × ${SAMPLE_PARCEL.heightCm} cm, computed live from each route's rate card. One example of each kind of route: local, short and long domestic, and international.`}
        >
          {anyPlaceholder ? (
            <PlaceholderBadge className="w-fit">[PLACEHOLDER rates: awaiting JMS rate cards]</PlaceholderBadge>
          ) : null}
          {samples.length ? (
            <SimpleTable
              caption="Prices by route and service level"
              columns={["Route", "Service", "Delivery window", "Charged on", "Price"]}
              rows={samples.map((s) => ({
                key: s.key,
                cells: [
                  s.originName === s.destinationName
                    ? `Within ${s.originName}`
                    : `${s.originName} → ${s.destinationName}`,
                  s.tierLabel,
                  <span key="t" className="font-mono">
                    {formatTransit(s.transitDaysMin, s.transitDaysMax)}
                    {s.international ? " + customs" : ""}
                  </span>,
                  <span key="w" className="font-mono">
                    {formatKg(s.breakdown.chargeableGrams)}
                  </span>,
                  <span key="p" className="font-mono font-semibold text-slate-900">
                    {formatMoney(s.breakdown.total, s.breakdown.currency)}
                  </span>,
                ],
              }))}
            />
          ) : (
            <p className="text-slate-600">Prices appear here as routes open. Use the calculator above.</p>
          )}
          <p className="text-sm text-slate-600">
            International prices include the customs and handling fee but not duties and taxes. Prices starting in Ghana
            are in cedis.
          </p>
        </BlockSection>
      </Suspense>

      {/* 6. Business volume pricing */}
      <Suspense>
        <SplitFeature
          id="volume"
          tone="dark"
          label="Business volume pricing"
          title="Ship more, pay less per parcel."
          body={
            <>
              <p>
                Businesses that ship regularly can apply for volume pricing on a business account. Rates are agreed per
                account, based on your routes and monthly volume, and applied automatically to every booking.
              </p>
              <WhenKnown token="[PLACEHOLDER: volume discount tiers and qualifying volumes]">
                <p>
                  <PlaceholderBadge>[PLACEHOLDER: volume discount tiers and qualifying volumes]</PlaceholderBadge>
                </p>
              </WhenKnown>
            </>
          }
          bullets={[
            "Bulk booking by CSV upload",
            "One business wallet with statements",
            "Team members with their own permissions",
            "A named contact for your account",
          ]}
          image={{
            src: "/images/hero/warehouse-operations-in-golden-light.jpg",
            alt: "Warehouse manager with a tablet between stacked shelves while a forklift works",
          }}
          actions={[
            { href: "/business", label: "Business solutions" },
            { href: "/contact", label: "Talk to sales" },
          ]}
        />
      </Suspense>

      {/* 7. Insurance pricing */}
      <Suspense>
        <BlockSection
          id="insurance"
          tone="white"
          label="Insurance pricing"
          title="Optional cover, priced on what your goods are worth."
          description={INSURANCE.intro}
        >
          <SimpleTable
            caption="Insurance pricing details"
            columns={["Item", "Detail"]}
            rows={[
              { key: "basis", cells: ["How it's priced", "On the declared value of the goods"] },
              {
                key: "rate",
                cells: [
                  "Rate",
                  <PlaceholderBadge key="r">[PLACEHOLDER: insurance rate and minimum premium]</PlaceholderBadge>,
                ],
              },
              {
                key: "max",
                cells: [
                  "Maximum insured value",
                  <PlaceholderBadge key="m">[PLACEHOLDER: maximum insured value per shipment]</PlaceholderBadge>,
                ],
              },
              {
                key: "liability",
                cells: [
                  "Without cover",
                  <PlaceholderBadge key="l">[PLACEHOLDER: standard liability without cover]</PlaceholderBadge>,
                ],
              },
              { key: "add", cells: ["How to add it", "Choose cover at checkout, before you pay"] },
            ]}
          />
          <p className="text-slate-600">
            Claims follow our{" "}
            <Link
              href="/legal/claims-policy"
              className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
            >
              claims policy
            </Link>
            .
          </p>
        </BlockSection>
      </Suspense>

      {/* 8. Duties and taxes */}
      <Suspense>
        <BlockSection id="duties" label="Duties and taxes" title="What our price includes, and what it doesn't.">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 md:grid-cols-2">
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <h3 className="font-display text-lg font-bold text-slate-900">Included in the JMS price</h3>
              <ul className="flex flex-col gap-2 text-slate-700">
                {[
                  "Base rate, weight or volume charge and route rate",
                  "Fuel surcharge",
                  "Customs and handling fee for international shipments",
                  "Service fee",
                ].map((i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-blue-600" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <h3 className="font-display text-lg font-bold text-slate-900">Not included</h3>
              <ul className="flex flex-col gap-2 text-slate-700">
                {[
                  "Import duties and taxes set by the destination country's customs",
                  "Charges for permits or licences some goods need",
                  "Optional insurance cover, unless you add it at checkout",
                ].map((i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-warning" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Callout title="Who pays duties?" tone="warning">
            Duties and taxes are decided by customs, not by JMS, and depend on the goods, their value and the
            destination country. We show you before shipping who is expected to pay them.{" "}
            <PlaceholderBadge>[PLACEHOLDER: JMS duties payment process (sender or receiver pays)]</PlaceholderBadge>
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection tone="light" id="faq" label="FAQ" title="Pricing questions, answered." faqs={PRICING_FAQS} />
      </Suspense>

      {/* 10. CTA */}
      <CtaBand
        id="pricing-cta"
        title="Know the price before you ship."
        body="Get a full quote for your route in seconds, then book when you're ready."
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/business", label: "Business pricing" },
        ]}
      />
    </main>
  );
}
