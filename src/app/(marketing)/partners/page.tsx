import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bike, Building2, Globe2, Handshake, Layers, ShieldCheck } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  ChecklistColumns,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SplitFeature,
  Steps,
  TableSection,
} from "@/components/marketing/page/blocks";
import {
  CONDUCT,
  COURIER_APPLY,
  PARTNER_FAQS_COMMON,
  RIDER_APPLY,
  TRUST,
} from "@/components/marketing/partners/content";

export const metadata = pageMetadata({
  title: "Partner with JMS",
  eyebrow: "Partners",
  path: "/partners",
  description:
    "Grow with JMS as an independent rider or as a courier or freight company. How partnering works, what we ask for, how approval works and how you get paid.",
});

const PATHS = [
  {
    icon: Bike,
    title: "Independent riders",
    body: "Deliver parcels on your motorcycle, bicycle, car or van. Work when you choose and earn a commission on every completed delivery.",
    href: "/partners/riders",
    apply: RIDER_APPLY,
    applyLabel: "Apply to ride",
    image: {
      src: "/images/hero/golden-hour-delivery-ride.jpg",
      alt: "A dispatch rider on a motorcycle at golden hour",
    },
  },
  {
    icon: Building2,
    title: "Courier and freight companies",
    body: "Carry JMS shipments on the routes your fleet already runs, by road, air or sea, under a partner contract with regular settlements.",
    href: "/partners/couriers",
    apply: COURIER_APPLY,
    applyLabel: "Apply as a company",
    image: {
      src: "/images/hero/golden-sunrise-highway-big-rig.jpg",
      alt: "A heavy goods truck on a highway at sunrise",
    },
  },
];

const FAQS = [
  {
    question: "Should I apply as a rider or as a company?",
    answer:
      "Apply as a rider if you deliver yourself, on your own vehicle. Apply as a company if you run a registered courier, haulage or freight business with your own team or fleet.",
  },
  {
    question: "Where do partners work?",
    answer:
      "Where JMS has active routes, and on the routes we are opening. See our network page for current coverage, and tell us where you operate when you apply.",
  },
  {
    question: "How long does approval take?",
    answer:
      "It depends on how complete your documents are. We contact you if anything is missing, and you can check your application status after you apply.",
  },
  ...PARTNER_FAQS_COMMON,
];

export default function PartnersPage() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Partners", href: "/partners" }]}
        eyebrow="Partner with JMS"
        title="Grow with a global logistics partner."
        highlight={["global logistics partner."]}
        description="JMS owns the customer experience, tracking and orchestration. Verified riders and partner companies do the moving. Join them."
        image={{
          src: "/images/hero/sunset-cargo-apron-operations.jpg",
          alt: "Cargo being handled on an airport apron at sunset",
        }}
        actions={[
          { href: "/partners/riders", label: "Become a rider" },
          { href: "/partners/couriers", label: "Partner as a company" },
        ]}
      />

      {/* 2. Why partner */}
      <Suspense fallback={<BelowFold />}>
        <FeatureGrid
          id="why"
          tone="white"
          eyebrow="Why partner with JMS"
          title="We bring the shipments. You bring the wheels."
          highlight={["You bring the wheels."]}
          columns={4}
          items={[
            {
              icon: Layers,
              title: "Steady work",
              body: "Jobs from JMS customers and businesses, offered to you through one app or portal.",
            },
            {
              icon: Globe2,
              title: "Road, air and sea",
              body: "Local, nationwide and international work, depending on what you run and where.",
            },
            {
              icon: ShieldCheck,
              title: "A trusted network",
              body: "Every partner is verified, so customers trust the people carrying their goods, including you.",
            },
            {
              icon: Handshake,
              title: "Clear terms",
              body: "You see what a job pays before you accept it, and every completed job is recorded.",
            },
          ]}
        />
      </Suspense>

      {/* 3. Choose your path */}
      <Suspense>
        <BlockSection
          id="paths"
          eyebrow="Two ways to partner"
          title="Choose the partnership that fits you."
          highlight={["fits you"]}
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            {PATHS.map((p) => (
              <li
                key={p.href}
                className="group relative flex flex-col overflow-hidden rounded-[28px] border border-slate-100 bg-white"
              >
                <div className="relative aspect-[16/9]">
                  <Image
                    src={p.image.src}
                    alt={p.image.alt}
                    fill
                    sizes="(min-width: 1024px) 45vw, 100vw"
                    quality={72}
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-4 p-6 md:p-8">
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                    <p.icon aria-hidden className="size-6" />
                  </span>
                  <h3 className="font-display text-2xl font-bold text-slate-900">
                    <Link
                      href={p.href}
                      className="outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
                    >
                      {p.title}
                    </Link>
                  </h3>
                  <p className="leading-relaxed text-slate-600">{p.body}</p>
                  <span className="mt-auto inline-flex items-center gap-2 font-semibold text-blue-700">
                    Learn more
                    <ArrowUpRight
                      aria-hidden
                      className="size-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 4. Comparison */}
      <Suspense>
        <TableSection
          id="compare"
          tone="white"
          eyebrow="Side by side"
          title="Riders and companies compared."
          highlight={["compared"]}
          caption="Comparison of rider and company partnerships"
          columns={["", "Independent riders", "Courier and freight companies"]}
          rows={[
            {
              key: "who",
              cells: [
                "Who it's for",
                "Individuals delivering on their own vehicle",
                "Registered courier, haulage and freight businesses",
              ],
            },
            {
              key: "work",
              cells: [
                "Typical work",
                "Pickups and last-mile deliveries in town",
                "Trunk legs between cities and countries, and bulk loads",
              ],
            },
            {
              key: "tools",
              cells: ["Your tools", "The JMS rider app on your phone", "The JMS partner portal for your whole team"],
            },
            {
              key: "pay",
              cells: [
                "How you're paid",
                "Per-job commission into your rider wallet, withdrawn to your bank",
                "Contract rates, settled to your company bank account",
              ],
            },
            {
              key: "docs",
              cells: [
                "What we ask for",
                "ID, licence and vehicle papers",
                "Business registration, licences and insurance",
              ],
            },
            {
              key: "apply",
              cells: [
                "Apply",
                <Link key="r" href={RIDER_APPLY} className="font-semibold text-highlight underline underline-offset-4">
                  Rider application
                </Link>,
                <Link
                  key="c"
                  href={COURIER_APPLY}
                  className="font-semibold text-highlight underline underline-offset-4"
                >
                  Company application
                </Link>,
              ],
            },
          ]}
        />
      </Suspense>

      {/* 5. Earnings and benefits */}
      <Suspense>
        <ChecklistColumns
          id="earnings"
          eyebrow="Earnings and benefits"
          title="How partners get paid."
          highlight={["get paid"]}
          columns={[
            {
              title: "Riders",
              items: [
                "A commission on every completed delivery, shown before you accept",
                "Earnings added to your JMS rider wallet",
                "Withdraw to a verified bank account in your name",
                <PlaceholderBadge key="p" className="whitespace-normal">
                  [PLACEHOLDER: rider commission structure and withdrawal timing]
                </PlaceholderBadge>,
              ],
            },
            {
              title: "Companies",
              items: [
                "A partner contract with agreed routes and rates",
                "Every completed job recorded against your account",
                "Payout requests to your verified company bank account",
                <PlaceholderBadge key="p" className="whitespace-normal">
                  [PLACEHOLDER: contract rate structure and settlement cycle]
                </PlaceholderBadge>,
              ],
            },
          ]}
        />
      </Suspense>

      {/* 6. Requirements */}
      <Suspense>
        <ChecklistColumns
          id="requirements"
          tone="white"
          eyebrow="Requirements"
          title="What we'll ask for."
          highlight={["ask for"]}
          description="Full lists are on the rider and company pages. These are the essentials."
          columns={[
            {
              title: "Riders",
              items: [
                "Valid government-issued photo ID and a selfie",
                "A licence for your vehicle",
                "Vehicle papers: registration and proof you may use it",
                "A smartphone with camera and data, and a bank account in your name",
              ],
            },
            {
              title: "Companies",
              items: [
                "Business registration (for example a CAC certificate in Nigeria)",
                "Any operating licence your services require",
                "Goods-in-transit and vehicle insurance",
                "Fleet list, routes covered and a director's ID",
              ],
            },
          ]}
        />
      </Suspense>

      {/* 7. Approval */}
      <Suspense>
        <Steps
          id="approval"
          eyebrow="How approval works"
          title="JMS reviews every application."
          highlight={["every application"]}
          description="Nobody carries a JMS shipment until our partner team approves them. That's how customers know who has their goods."
          steps={[
            {
              title: "Apply online",
              body: "Choose rider or company and fill in the application. Save and come back any time.",
            },
            { title: "Send documents", body: "Upload or photograph your documents. Everything is stored privately." },
            {
              title: "JMS reviews",
              body: "A JMS team member checks every document and contacts you if anything is missing.",
            },
            { title: "Start working", body: "Once approved, your account is switched on and jobs start appearing." },
          ]}
        />
      </Suspense>

      {/* 8. App features */}
      <Suspense>
        <SplitFeature
          id="app"
          tone="dark"
          eyebrow="Apps for partners"
          title="Built for the road, not the office."
          highlight={["the road"]}
          body={
            <p>
              Riders use the JMS rider app and companies use the partner portal. Both run in the browser and install to
              your home screen, with no app store download.
            </p>
          }
          bullets={[
            "Real-time job alerts with accept and decline",
            "Camera scanning for QR codes and barcodes",
            "Proof of delivery by code, signature or photo",
            "Works offline and syncs when signal returns",
            "Wallets, settlements and payout requests",
          ]}
          image={{
            src: "/images/hero/warehouse-worker-scanning-package.jpg",
            alt: "A warehouse worker scanning a package barcode",
          }}
          actions={[
            { href: "/partners/riders#app", label: "The rider app" },
            { href: "/partners/couriers#portal", label: "The partner portal" },
          ]}
        />
      </Suspense>

      {/* 9. Safety and conduct */}
      <Suspense>
        <FeatureGrid
          id="conduct"
          eyebrow="Safety and conduct"
          title="Standards every partner keeps."
          highlight={["every partner"]}
          items={CONDUCT}
        />
      </Suspense>

      {/* 10. Our commitments */}
      <Suspense>
        <FeatureGrid
          id="trust"
          tone="white"
          eyebrow="Our side of the deal"
          title="What partners can expect from JMS."
          highlight={["from JMS"]}
          columns={4}
          items={TRUST}
        />
      </Suspense>

      {/* 11. FAQ */}
      <Suspense>
        <FaqSection id="partner-faq" eyebrow="Questions" title="Partnering with JMS." highlight={["JMS"]} faqs={FAQS} />
      </Suspense>

      {/* 12. CTA */}
      <CtaBand
        id="partners-cta"
        title="Wherever it needs to go, let's get it there together."
        highlight="together."
        body={brand.tagline}
        actions={[
          { href: RIDER_APPLY, label: "Apply to ride" },
          { href: COURIER_APPLY, label: "Apply as a company" },
        ]}
      />
    </main>
  );
}
