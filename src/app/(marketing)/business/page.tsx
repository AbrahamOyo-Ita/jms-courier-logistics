import { Suspense } from "react";
import Link from "next/link";
import {
  BarChart3,
  Clock,
  Code2,
  FileSpreadsheet,
  Headset,
  Layers,
  Mail,
  PackageSearch,
  Phone,
  Plug,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Timer,
  TrendingDown,
  Wallet,
  Webhook,
} from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { formatKg, formatMoney } from "@/lib/pricing/engine";
import { formatTransit, routesBetween } from "@/lib/network/serviceability";
import { TIER_META } from "@/lib/network/types";
import { getNetwork } from "@/server/network/repository";
import { quoteShipment } from "@/server/quotes/quote-service";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SimpleTable,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { BusinessLeadForm } from "@/components/marketing/business/lead-form";
import { DashboardMock } from "@/components/marketing/business/dashboard-mock";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Business shipping",
  eyebrow: "JMS for business",
  path: "/business",
  description:
    "Shipping for online stores, SMEs and enterprises: bulk booking, a business wallet and credit, analytics, an API and a dedicated account manager. Road, air and sea, across Nigeria and abroad.",
});

const PROBLEMS = [
  {
    icon: Timer,
    title: "Hours lost booking one by one",
    body: "Typing every order into a courier form, then copying tracking numbers back to customers, eats the day.",
  },
  {
    icon: PackageSearch,
    title: "“Where is my order?” messages",
    body: "When customers can't see progress, they message you. Every message is time you're not selling.",
  },
  {
    icon: Receipt,
    title: "Unclear costs",
    body: "Prices that change at the counter and surprise surcharges make it hard to price your products.",
  },
  {
    icon: Layers,
    title: "Too many couriers",
    body: "One company for town, another for interstate, another for abroad. Three bills, three ways to track.",
  },
];

const SOLUTIONS = [
  {
    icon: FileSpreadsheet,
    title: "Bulk booking",
    body: "Upload a CSV or Excel file of orders, fix any errors in place, see every price, pay once and print all labels together.",
  },
  {
    icon: Wallet,
    title: "Wallet and credit",
    body: "Top up a business wallet and ship without paying each time. Approved businesses can ship on credit and settle a monthly invoice.",
  },
  {
    icon: BarChart3,
    title: "Analytics",
    body: "Monthly volume, spend, top routes and on-time rate in one place, with CSV export for your accountant.",
  },
  {
    icon: Code2,
    title: "API and webhooks",
    body: "Create shipments from your own store or ERP and get tracking updates pushed to your system.",
    href: "/business/developers",
  },
  {
    icon: Headset,
    title: "Dedicated account manager",
    body: "One named person at JMS who knows your business, your routes and your customers.",
  },
  {
    icon: TrendingDown,
    title: "Volume rates",
    body: "Ship more, pay less per parcel. Rates are agreed with each business based on its volume and routes.",
  },
];

const INTEGRATIONS = [
  {
    icon: Code2,
    title: "REST API",
    tag: "Preview",
    body: "Quotes, shipments, labels and tracking over HTTPS with JSON. Test and live keys.",
    href: "/business/developers",
  },
  {
    icon: Webhook,
    title: "Webhooks",
    tag: "Preview",
    body: "Signed events for every milestone, so your store updates itself the moment a parcel moves.",
    href: "/business/developers#webhooks",
  },
  {
    icon: FileSpreadsheet,
    title: "CSV and Excel upload",
    tag: "Dashboard",
    body: "No developer needed. Download our template, fill it from any spreadsheet and upload.",
  },
  {
    icon: ShoppingBag,
    title: "Shopify",
    tag: "Coming soon",
    body: "Book JMS shipments and send tracking to customers straight from your Shopify orders.",
  },
  {
    icon: ShoppingCart,
    title: "WooCommerce",
    tag: "Coming soon",
    body: "A WordPress plugin for JMS rates at checkout and one-click booking.",
  },
  {
    icon: Plug,
    title: "Something else?",
    tag: "Tell us",
    body: "Using another platform or marketplace? Tell us in the form below so we can plan for it.",
    href: "#talk-to-sales",
  },
];

const KYB_STEPS = [
  {
    title: "Open a business account",
    body: "Sign up with your work email and phone number, and add your company name and country.",
  },
  {
    title: "Send your business details",
    body: "Upload your company registration documents (for example your CAC certificate in Nigeria), your address and the ID of a director or owner.",
  },
  {
    title: "JMS verifies your business",
    body: "Our team checks your documents. We contact you if anything is missing, and we tell you when you're approved.",
  },
  {
    title: "Fund your wallet and ship",
    body: "Top up your wallet, invite your team and book your first shipments. Ask about credit and volume rates once you're shipping.",
  },
];

const FAQS = [
  {
    question: "Who can open a JMS business account?",
    answer:
      "Any registered business that sends parcels regularly: online stores, shops, distributors, offices and agencies. We verify each business before turning on credit and live API keys.",
  },
  {
    question: "How do I pay for business shipments?",
    answer:
      "Top up your business wallet by card or bank transfer through Paystack and each booking is paid from the wallet. Approved businesses can also ship on credit and pay a monthly invoice.",
  },
  {
    question: "How are business rates worked out?",
    answer:
      "Every shipment starts from the same route rate card as our public calculator: base rate, chargeable weight, route rate and fuel surcharge, plus customs handling for international parcels. Volume rates are agreed with each business. Tell us your monthly volume and main routes in the form on this page.",
  },
  {
    question: "Can my whole team use one account?",
    answer:
      "Yes. Invite staff and choose what each person can do: create shipments, see billing, manage the team or manage API keys.",
  },
  {
    question: "Do my customers get tracking updates?",
    answer:
      "Yes. Every shipment gets one tracking ID, and receivers can follow it on our tracking page and opt in to SMS updates. With webhooks, your own store can show the same updates.",
  },
  {
    question: "What about customs between Ghana and Nigeria?",
    answer:
      "International shipments include customs handling in the price. Import duties and taxes are set by customs authorities, not JMS, and depend on what you send and its declared value. We tell you before you pay if anything else may be due.",
  },
  {
    question: "Do you integrate with Shopify or WooCommerce?",
    answer:
      "Not yet. Both are on our roadmap. Today you can upload orders by CSV or Excel, and developers can request sandbox access to our API.",
  },
  {
    question: "What can't I send?",
    answer:
      "Some goods are prohibited or restricted. Every item description is checked against our prohibited items list before payment. See the full list on our prohibited items page.",
  },
];

/** The scenario parcel: one boxed clothing order. */
const SCENARIO_PARCEL = {
  weightKg: 1,
  lengthCm: 30,
  widthCm: 25,
  heightCm: 5,
  parcelType: "parcel",
} as const;

export default async function BusinessPage() {
  const net = await getNetwork();
  const routes = routesBetween(net, "accra", "lagos");
  const quote = routes.length
    ? quoteShipment(net, { originCityId: "accra", destinationCityId: "lagos", ...SCENARIO_PARCEL })
    : null;
  const options = quote?.ok ? quote.options : [];
  const placeholderRates = options.some((o) => o.placeholder);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Business", href: "/business" }]}
        eyebrow="JMS for business"
        title="Ship every order. Manage it from one place."
        highlight={["one place."]}
        description="Bulk booking, a business wallet, live tracking for your customers and an API for your store. Road, air and sea, across Nigeria and beyond."
        image={{
          src: "/images/hero/warehouse-operations-in-golden-light.jpg",
          alt: "Staff sorting parcels on shelves in a warehouse in warm light",
        }}
        actions={[
          { href: "#talk-to-sales", label: "Talk to sales" },
          { href: "/business/developers", label: "Developers and API" },
        ]}
      />

      {/* 2. Problems we solve */}
      <Suspense fallback={<BelowFold />}>
        <FeatureGrid
          id="problems"
          tone="white"
          eyebrow="Problems we solve"
          title="Shipping should help you sell, not slow you down."
          highlight={["help you sell"]}
          description="We hear the same four problems from businesses of every size."
          columns={4}
          items={PROBLEMS}
        />
      </Suspense>

      {/* 3. Solutions */}
      <Suspense>
        <FeatureGrid
          id="solutions"
          eyebrow="What you get"
          title="Everything a growing business needs to ship."
          highlight={["growing business"]}
          items={SOLUTIONS}
          footer={
            <Callout title="Business features are opening in stages">
              We are rolling out business accounts feature by feature. Tell us what you need in the form below and
              we&apos;ll set you up as each one goes live.
            </Callout>
          }
        />
      </Suspense>

      {/* 4. Example scenario */}
      <Suspense>
        <BlockSection
          id="scenario"
          tone="white"
          eyebrow="An example"
          title="An Accra clothing store, shipping to shoppers in Lagos."
          highlight={["Accra", "Lagos"]}
          description="Here is how a clothing merchant in Accra could use JMS to deliver orders to customers in Lagos. The routes and prices below come from our live route data."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <ol className="flex flex-col gap-5">
              {[
                ["Orders come in", "The store exports the day's Lagos orders from its shop as a spreadsheet."],
                [
                  "One upload, one payment",
                  "The file is uploaded to the JMS dashboard. Every row is checked and priced, and the batch is paid from the business wallet.",
                ],
                [
                  "Labels and handover",
                  "Labels print in one PDF. Parcels are collected or dropped off, and each one is scanned in.",
                ],
                [
                  "Across the border",
                  "JMS handles export and import customs paperwork on the Accra to Lagos route, by air or by road.",
                ],
                [
                  "Delivered in Lagos",
                  "A verified rider delivers each parcel and confirms with a code or photo. The shopper gets updates all the way.",
                ],
              ].map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span
                    aria-hidden
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-700 font-mono text-sm font-semibold text-white"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      <span className="sr-only">Step {i + 1}: </span>
                      {title}
                    </h3>
                    <p className="mt-1 leading-relaxed text-slate-600">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-4">
              {options.length ? (
                <>
                  <SimpleTable
                    caption={`Accra to Lagos: services for one ${formatKg(SCENARIO_PARCEL.weightKg * 1000)} parcel, ${SCENARIO_PARCEL.lengthCm} × ${SCENARIO_PARCEL.widthCm} × ${SCENARIO_PARCEL.heightCm} cm`}
                    columns={["Service", "Transit time", "Price per parcel", "Customs"]}
                    rows={options.map((o) => ({
                      key: o.routeId,
                      cells: [
                        TIER_META[o.tier].label,
                        formatTransit(o.transitDaysMin, o.transitDaysMax),
                        <span key="p" className="font-mono text-slate-900">
                          {formatMoney(o.breakdown.total, o.breakdown.currency)}
                        </span>,
                        "Included",
                      ],
                    }))}
                  />
                  <p className="text-sm text-slate-600">
                    For one {formatKg(SCENARIO_PARCEL.weightKg * 1000)} parcel measuring {SCENARIO_PARCEL.lengthCm} ×{" "}
                    {SCENARIO_PARCEL.widthCm} × {SCENARIO_PARCEL.heightCm} cm, before any volume rate. Import duties and
                    taxes are extra where they apply.{" "}
                    {placeholderRates ? (
                      <PlaceholderBadge>[PLACEHOLDER: rates and transit times awaiting JMS sign-off]</PlaceholderBadge>
                    ) : null}
                  </p>
                </>
              ) : (
                <Callout title="This route is not open yet">
                  Accra to Lagos is not an active route right now, so we can&apos;t show prices.{" "}
                  <Link href="/network" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                    See active routes
                  </Link>
                  .
                </Callout>
              )}
              <Button asChild variant="outline" arrow className="w-fit">
                <Link href="/ship">Price your own parcel</Link>
              </Button>
            </div>
          </div>
        </BlockSection>
      </Suspense>

      {/* 5. Dashboard */}
      <Suspense>
        <SplitFeature
          id="dashboard"
          eyebrow="Your dashboard"
          title="Every shipment, every naira and cedi, on one screen."
          highlight={["one screen"]}
          body={
            <p>
              See what&apos;s moving, what&apos;s delivered and what needs attention. Search any tracking ID, top up
              your wallet and download reports without calling anyone.
            </p>
          }
          bullets={[
            "Live status for every shipment, with exceptions flagged first",
            "Wallet balance, top-ups and monthly invoices",
            "Volume, spend and on-time rate by route",
            "Team members with their own permissions",
          ]}
          aside={<DashboardMock />}
        />
      </Suspense>

      {/* 6. Integrations */}
      <Suspense>
        <FeatureGrid
          id="integrations"
          tone="dark"
          eyebrow="Integrations"
          title="Connect JMS to the way you already sell."
          highlight={["the way you already sell"]}
          items={INTEGRATIONS}
          footer={
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="gold" arrow>
                <Link href="/business/developers">Read the developer docs</Link>
              </Button>
              <Button asChild variant="glass">
                <Link href="/business/developers/reference">API reference</Link>
              </Button>
            </div>
          }
        />
      </Suspense>

      {/* 7. Pricing tiers */}
      <Suspense>
        <BlockSection
          id="pricing"
          eyebrow="Business pricing"
          title="Start paying as you go. Talk to us as you grow."
          highlight={["as you grow"]}
          description="Every price is worked out the same way, from the route's rate card. What changes with volume is your rate, how you pay and the help you get."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
            {[
              {
                name: "Pay as you go",
                who: "For businesses getting started",
                points: [
                  "Same rates as our public calculator",
                  "Pay per shipment from your wallet",
                  "Bulk upload and team access",
                ],
                note: null,
                cta: { href: "/pricing", label: "How pricing works" },
              },
              {
                name: "Volume",
                who: "For regular senders",
                points: [
                  "Lower rates agreed for your main routes",
                  "A dedicated account manager",
                  "Analytics by route and month",
                ],
                note: "[PLACEHOLDER: volume thresholds and discount bands, supplied by JMS]",
                cta: { href: "#talk-to-sales", label: "Talk to sales" },
              },
              {
                name: "Credit account",
                who: "For approved businesses",
                points: [
                  "Ship now, pay a monthly invoice",
                  "A statement of every shipment and payment",
                  "Everything in Volume",
                ],
                note: "[PLACEHOLDER: credit terms and approval criteria, supplied by JMS]",
                cta: { href: "#talk-to-sales", label: "Talk to sales" },
              },
            ].map((t, i) => (
              <li
                key={t.name}
                className={
                  i === 1
                    ? "flex flex-col gap-5 rounded-[24px] border border-blue-500/30 bg-white p-6 shadow-soft"
                    : "flex flex-col gap-5 rounded-[24px] border border-slate-100 bg-white p-6"
                }
              >
                <div>
                  <h3 className="font-display text-2xl font-extrabold text-slate-900">{t.name}</h3>
                  <p className="mt-1 text-slate-600">{t.who}</p>
                </div>
                <p className="font-display text-xl font-bold text-blue-700">
                  {i === 0 ? "Calculator rates" : "Talk to sales"}
                </p>
                <ul className="flex flex-col gap-2 text-slate-700">
                  {t.points.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-blue-600" />
                      {p}
                    </li>
                  ))}
                </ul>
                {t.note ? <PlaceholderBadge className="w-fit whitespace-normal">{t.note}</PlaceholderBadge> : null}
                <Button asChild variant={i === 1 ? "primary" : "outline"} arrow={i === 1} className="mt-auto w-fit">
                  <Link href={t.cta.href}>{t.cta.label}</Link>
                </Button>
              </li>
            ))}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 8. KYB onboarding */}
      <Suspense>
        <Steps
          id="onboarding"
          tone="white"
          eyebrow="Getting started"
          title="Four steps to your first business shipment."
          highlight={["first business shipment"]}
          description="We verify every business (know your business, or KYB) to keep the network safe for senders, receivers and riders."
          steps={KYB_STEPS}
          footer={
            <Button asChild arrow className="w-fit">
              <Link href="/signup/business">Open a business account</Link>
            </Button>
          }
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          id="business-faq"
          eyebrow="Questions"
          title="Business shipping questions."
          highlight={["Business"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 10. Lead form */}
      <Suspense>
        <BlockSection
          id="talk-to-sales"
          eyebrow="Talk to sales"
          title="Tell us how you ship. We'll show you how JMS fits."
          highlight={["how JMS fits"]}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <div className="flex flex-col gap-6">
              <p className="text-lg leading-relaxed text-slate-600">
                Share your volume and main routes and the JMS business team will reply with rates and next steps. Prefer
                to talk now?
              </p>
              <ul className="flex flex-col gap-3">
                <li>
                  <a
                    href={`tel:${brand.contact.phone.replace(/\s+/g, "")}`}
                    className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 font-medium text-slate-900 outline-none hover:border-blue-500/30 focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Phone aria-hidden className="size-5 text-blue-700" />
                    {brand.contact.phone}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${brand.contact.email}?subject=${encodeURIComponent("Business shipping enquiry")}`}
                    className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 font-medium break-all text-slate-900 outline-none hover:border-blue-500/30 focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Mail aria-hidden className="size-5 shrink-0 text-blue-700" />
                    {brand.contact.email}
                  </a>
                </li>
                <li className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-slate-600">
                  <Clock aria-hidden className="size-5 shrink-0 text-blue-700" />
                  <span>
                    Sales hours: <PlaceholderBadge>[PLACEHOLDER: business team hours]</PlaceholderBadge>
                  </span>
                </li>
              </ul>
            </div>
            <BusinessLeadForm />
          </div>
        </BlockSection>
      </Suspense>

      {/* 11. CTA */}
      <CtaBand
        id="business-cta"
        title="Your orders. Our priority."
        highlight="Our priority."
        body={brand.lines.global}
        actions={[
          { href: "/signup/business", label: "Open a business account" },
          { href: "#talk-to-sales", label: "Talk to sales" },
        ]}
      />
    </main>
  );
}
