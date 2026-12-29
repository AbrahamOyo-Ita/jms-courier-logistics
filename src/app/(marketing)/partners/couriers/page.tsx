import { Suspense } from "react";
import {
  Boxes,
  Briefcase,
  ClipboardList,
  FileSignature,
  Globe2,
  Landmark,
  LineChart,
  MapIcon,
  ScanBarcode,
  Truck,
  Users,
} from "lucide-react";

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
} from "@/components/marketing/page/blocks";
import {
  approvalSteps,
  CONDUCT,
  COURIER_APPLY,
  PARTNER_FAQS_COMMON,
  TRUST,
} from "@/components/marketing/partners/content";

export const metadata = pageMetadata({
  title: "Courier and freight partners",
  eyebrow: "Partners · Companies",
  path: "/partners/couriers",
  description:
    "Courier, haulage and freight companies: carry JMS shipments on the routes you already run. Contracts, settlements, a partner portal and a job board. Requirements and how approval works.",
});

const WHY = [
  {
    icon: Boxes,
    title: "More loads on your routes",
    body: "Fill spare capacity with JMS shipments on the corridors and areas you already cover.",
  },
  {
    icon: Globe2,
    title: "Part of a wider network",
    body: `JMS moves goods by road, air and sea, locally, nationwide and internationally. ${brand.lines.connection}`,
  },
  {
    icon: ClipboardList,
    title: "Clear jobs, clear paperwork",
    body: "Each job states the pickup, drop-off, pieces and weight up front, and every handover is scanned.",
  },
  {
    icon: Briefcase,
    title: "We handle the customer",
    body: "JMS owns booking, payment, tracking and customer support. You focus on moving the goods.",
  },
];

const FAQS = [
  {
    question: "What kinds of companies can partner with JMS?",
    answer:
      "Registered courier companies, haulage and trucking firms, freight forwarders, and air or sea cargo operators who can carry JMS shipments on routes we serve or plan to serve.",
  },
  {
    question: "Do we have to accept every job?",
    answer:
      "No. Trunk jobs appear on your job board and your team chooses which to accept or decline, within the terms of your contract.",
  },
  {
    question: "How are we paid?",
    answer:
      "Completed jobs are added to your settlement balance in the partner portal, with a record of every job. You request payouts to your verified company bank account. Contract rates and settlement cycles are agreed with each partner.",
  },
  {
    question: "Can several people from our company use the portal?",
    answer: "Yes. Add team members to the partner portal so dispatchers and drivers can handle jobs and scanning.",
  },
  {
    question: "Do you work with companies outside Nigeria?",
    answer:
      "Yes, where they serve JMS routes. Tell us your country, routes and services in the application and we will tell you where you fit.",
  },
  ...PARTNER_FAQS_COMMON,
];

export default function CouriersPage() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[
          { name: "Partners", href: "/partners" },
          { name: "Courier and freight companies", href: "/partners/couriers" },
        ]}
        eyebrow="Courier and freight partners"
        title="Your fleet. Our network. More freight on the move."
        highlight={["More freight on the move."]}
        description="Courier, haulage and freight companies partner with JMS to carry shipments on the routes they already run, with clear contracts, scanned handovers and regular settlements."
        image={{
          src: "/images/hero/golden-sunrise-highway-big-rig.jpg",
          alt: "A heavy goods truck on an open highway at sunrise",
        }}
        actions={[
          { href: COURIER_APPLY, label: "Apply as a company" },
          { href: "#requirements", label: "See requirements" },
        ]}
      />

      {/* 2. Why partner */}
      <Suspense fallback={<BelowFold />}>
        <FeatureGrid
          id="why"
          tone="white"
          eyebrow="Why partner with JMS"
          title="Keep your trucks full and your paperwork simple."
          highlight={["trucks full"]}
          columns={4}
          items={WHY}
        />
      </Suspense>

      {/* 3. Earnings and benefits */}
      <Suspense>
        <BlockSection
          id="earnings"
          eyebrow="Contracts and settlements"
          title="Agreed rates, recorded jobs, regular payouts."
          highlight={["regular payouts"]}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
            {[
              {
                icon: FileSignature,
                title: "Partner contracts",
                body: "A written agreement covering your routes, service levels, rates and responsibilities for goods in your care.",
                note: "[PLACEHOLDER: contract terms and rate structure, agreed per partner]",
              },
              {
                icon: Landmark,
                title: "Settlements",
                body: "Every completed job is recorded against your account. Request payouts to your verified company bank account from the portal.",
                note: "[PLACEHOLDER: settlement cycle and payout timing]",
              },
              {
                icon: LineChart,
                title: "Performance you can see",
                body: "On-time rate, exceptions and job history for your company, the same numbers JMS sees.",
                note: null,
              },
            ].map((c) => (
              <div key={c.title} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                  <c.icon aria-hidden className="size-6" />
                </span>
                <h3 className="font-display text-xl font-bold text-slate-900">{c.title}</h3>
                <p className="leading-relaxed text-slate-600">{c.body}</p>
                {c.note ? <PlaceholderBadge className="w-fit whitespace-normal">{c.note}</PlaceholderBadge> : null}
              </div>
            ))}
          </div>
        </BlockSection>
      </Suspense>

      {/* 4. Requirements */}
      <Suspense>
        <ChecklistColumns
          id="requirements"
          tone="white"
          eyebrow="Requirements"
          title="What we'll ask for when you apply."
          highlight={["when you apply"]}
          description="We use these to confirm who you are, what you're licensed to do and that goods in your care are covered."
          columns={[
            {
              title: "Your company",
              items: [
                "Business registration certificate (for example your CAC certificate in Nigeria, or the equivalent where you are registered)",
                "Company address and contact details",
                "ID of at least one director or owner",
                "A company bank account for settlements",
              ],
            },
            {
              title: "Licences and insurance",
              items: [
                "Any operating licence your services require where you work",
                "Insurance covering goods in transit",
                "Vehicle or fleet insurance",
              ],
            },
            {
              title: "Your operation",
              items: [
                "Fleet list with vehicle types, capacity and registration papers",
                "The routes, cities and areas you cover",
                "The services you offer: courier, road haulage, air or sea freight",
                "A named operations contact",
              ],
            },
          ]}
          footer={
            <PlaceholderBadge className="w-fit whitespace-normal">
              [PLACEHOLDER: exact licence and insurance requirements per country, confirmed by JMS]
            </PlaceholderBadge>
          }
        />
      </Suspense>

      {/* 5. How approval works */}
      <Suspense>
        <Steps
          id="approval"
          eyebrow="How approval works"
          title="JMS reviews every application."
          highlight={["every application"]}
          description="No company carries a JMS shipment until our partner team has checked its documents and approved it."
          steps={approvalSteps("company")}
          footer={
            <p className="text-slate-600">
              Review time: <PlaceholderBadge>[PLACEHOLDER: typical review time]</PlaceholderBadge>. You can see your
              application status at any time after you apply.
            </p>
          }
        />
      </Suspense>

      {/* 6. Partner portal */}
      <Suspense>
        <SplitFeature
          id="portal"
          tone="dark"
          eyebrow="The partner portal"
          title="Run JMS work from one portal."
          highlight={["one portal"]}
          body={<p>Works on desktop in the office and on phones in the yard. Install it to your home screen.</p>}
          bullets={[
            "Job board for trunk contracts: accept or decline",
            "Batch handover scanning, so every piece is accounted for",
            "Your routes and service areas, kept up to date",
            "Team members with their own logins",
            "Settlements, job history and payout requests",
          ]}
          image={{
            src: "/images/hero/dusk-cargo-loading-operation.jpg",
            alt: "Cargo being loaded onto a truck at dusk",
          }}
        />
      </Suspense>

      {/* 7. Feature grid */}
      <Suspense>
        <FeatureGrid
          id="tools"
          tone="white"
          eyebrow="Built for operations"
          title="Tools your dispatchers will actually use."
          highlight={["actually use"]}
          columns={4}
          items={[
            {
              icon: ScanBarcode,
              title: "Scan with any phone",
              body: "Read parcel barcodes and QR codes with a phone camera. No special hardware needed.",
            },
            {
              icon: Truck,
              title: "Jobs matched to your fleet",
              body: "Jobs are offered on the routes and areas you have told us you serve.",
            },
            {
              icon: MapIcon,
              title: "Live status",
              body: "Every scan updates the shipment's tracking, so customers and JMS see progress straight away.",
            },
            {
              icon: Users,
              title: "Your whole team",
              body: "Dispatchers, drivers and managers each get the access they need.",
            },
          ]}
        />
      </Suspense>

      {/* 8. Standards and trust */}
      <Suspense>
        <FeatureGrid
          id="conduct"
          eyebrow="Safety and conduct"
          title="Standards every partner keeps."
          highlight={["every partner"]}
          items={CONDUCT}
        />
      </Suspense>

      <Suspense>
        <FeatureGrid
          id="trust"
          tone="white"
          eyebrow="Our side of the deal"
          title="What you can expect from JMS."
          highlight={["from JMS"]}
          columns={4}
          items={TRUST}
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          id="courier-faq"
          eyebrow="Partner questions"
          title="Questions from courier and freight companies."
          highlight={["courier and freight companies"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 10. Apply CTA */}
      <CtaBand
        id="courier-cta"
        title="Let's move more together."
        highlight="together."
        body="JMS reviews every application. We'll contact you about next steps."
        actions={[
          { href: COURIER_APPLY, label: "Apply as a company" },
          { href: "/contact", label: "Talk to the partner team" },
        ]}
      />
    </main>
  );
}
