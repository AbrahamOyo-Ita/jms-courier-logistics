import { Suspense } from "react";
import { WhenKnown } from "@/components/marketing/placeholder-values";
import Link from "next/link";

import { formatKg, formatMoney, volumetricGrams } from "@/lib/pricing/engine";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { samplePrices } from "@/lib/services/sample-prices";
import { divisorGroups } from "@/lib/services/volumetric";
import { getNetwork } from "@/server/network/repository";
import { INSURANCE, PRICING_FAQS, PRICING_SUMMARY } from "@/content/services/pages";
import { Part } from "@/components/marketing/page/part";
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
import { PriceBoard } from "@/components/marketing/pricing/price-board";
import { PriceFormula } from "@/components/marketing/pricing/price-formula";
import { PriceScope } from "@/components/marketing/pricing/price-scope";
import { VolumetricCalculator } from "@/components/marketing/services/volumetric-calculator";
import { getInsuranceOptions } from "@/server/content/repository";
import { getPriceExamples } from "@/server/content/settings";
import { fill } from "@/lib/cms/fill";
import { pageSeo, pageText, withText } from "@/server/content/page-text";

export const revalidate = 300;

export const generateMetadata = () =>
  pageSeo("pricing", {
    title: "Delivery prices: courier and cargo rates by route",
    eyebrow: "How pricing works",
    path: "/pricing",
    description:
      "See what it costs to send a parcel with JMS on each route, what makes up the price, and work out the cost of your own shipment before you book.",
  });

/** One line for each part of the formula, in the same order as PRICING_SUMMARY, then the total. */
const PRICE_SUM = [
  { sign: "₦", label: "Base rate", detail: "Fixed for the route and service" },
  { sign: "+", label: "Weight charge", detail: "Chargeable weight × rate per kg" },
  { sign: "×", label: "Route rate", detail: "Applied to the weight charge" },
  { sign: "+", label: "Fuel", detail: "A percentage of the lines above" },
  { sign: "+", label: "Customs handling", detail: "International shipments only" },
  { sign: "+", label: "Service fee", detail: "A percentage of everything above" },
  { sign: "=", label: "Your price", detail: "Never less than the route's minimum charge" },
];

const INCLUDED = [
  "Base rate, weight or volume charge and route rate",
  "Fuel surcharge",
  "Customs and handling fee for international shipments",
  "Service fee",
];
const NOT_INCLUDED = [
  "Import duties and taxes set by the destination country's customs",
  "Charges for permits or licences some goods need",
  "Optional insurance cover, unless you add it at checkout",
];

async function PricingPage() {
  const [t, net, examples, cover] = await Promise.all([
    pageText("pricing"),
    getNetwork(),
    getPriceExamples(),
    getInsuranceOptions(),
  ]);
  const box = examples.parcel;
  const samples = samplePrices(net, examples.routes, box);
  const groups = divisorGroups();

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
      <Part first>
        <BlockSection
          compact
          id="formula"
          tone="white"
          label="The formula"
          title="Six parts, in plain words."
          description="Each route and service level has its own rate card. The engine applies the same steps to every shipment."
        >
          <PriceFormula
            parts={PRICING_SUMMARY}
            sum={PRICE_SUM}
            note="Sea cargo follows the same steps, but uses volume in cubic metres instead of weight. Every line is worked out to the kobo or pesewa and rounded once."
          />
        </BlockSection>
      </Part>

      {/* 3. Chargeable weight + volumetric calculator */}
      <Part>
        <BlockSection
          compact
          id="volumetric"
          label="Chargeable weight"
          title="Big, light boxes are charged for their space."
          description="We charge the higher of two weights: what the box weighs, or its length × width × height in cm divided by the service's divisor."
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
      </Part>

      {/* 4. Calculator */}
      <Part>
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
      </Part>

      {/* 5. Sample prices from rate cards */}
      <Part>
        <BlockSection
          compact
          id="sample-prices"
          label="Prices by route"
          title={fill(t("What a {kg} kg box costs on our routes."), { kg: box.actualKg })}
          description={fill(
            t("Live prices for a {kg} kg box measuring {size} cm. The lowest price on each route is marked in gold."),
            { kg: box.actualKg, size: `${box.lengthCm} × ${box.widthCm} × ${box.heightCm}` },
          )}
        >
          {samples.length ? (
            <PriceBoard prices={samples} caption="Prices by route and service level" />
          ) : (
            <p className="text-slate-600">Prices appear here as routes open. Use the calculator above.</p>
          )}
          <p className="text-sm text-slate-600">
            International prices include the customs and handling fee but not duties and taxes. Prices starting in Ghana
            are in cedis.
          </p>
        </BlockSection>
      </Part>

      {/* 6. Business volume pricing */}
      <Part>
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
      </Part>

      {/* 7. Insurance pricing */}
      <Part>
        <BlockSection
          compact
          id="insurance"
          tone="white"
          label="Insurance pricing"
          title="Optional cover, priced on what your goods are worth."
          description={INSURANCE.intro}
        >
          <SimpleTable
            caption="Insurance pricing details"
            columns={cover.length ? ["Cover", "Price", "Covers up to"] : ["Item", "Detail"]}
            rows={
              cover.length
                ? cover.map((c) => ({
                    key: c.id,
                    cells: [
                      c.name,
                      `${(c.premiumBps / 100).toLocaleString("en-NG")}% of the declared value`,
                      formatMoney(c.maxCoverMinor, c.currency),
                    ],
                  }))
                : [
                    { key: "basis", cells: ["How it's priced", "On the declared value of the goods"] },
                    { key: "rate", cells: ["Rate and limits", "Shown before you pay"] },
                    { key: "add", cells: ["How to add it", "Choose cover at checkout, before you pay"] },
                  ]
            }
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
      </Part>

      {/* 8. Duties and taxes */}
      <Part>
        <BlockSection
          compact
          id="duties"
          label="Duties and taxes"
          title="What our price includes, and what it doesn't."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 md:gap-4">
            <PriceScope tone="in" title="Included in the JMS price" items={INCLUDED} />
            <PriceScope tone="out" title="Not included" items={NOT_INCLUDED} />
          </div>
          <Callout title="Who pays duties?" tone="warning">
            Duties and taxes are decided by customs, not by JMS, and depend on the goods, their value and the
            destination country. We show you before shipping who is expected to pay them.{" "}
            <PlaceholderBadge>[PLACEHOLDER: JMS duties payment process (sender or receiver pays)]</PlaceholderBadge>
          </Callout>
        </BlockSection>
      </Part>

      {/* 9. FAQ */}
      <Part>
        <FaqSection tone="light" id="faq" label="FAQ" title="Pricing questions, answered." faqs={PRICING_FAQS} />
      </Part>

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

export default withText("pricing", PricingPage);
