import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bus, Plane, Ship } from "lucide-react";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { SERVICE_IMAGES } from "@/content/services";
import {
  TRANSPORT_FAQS,
  TRANSPORT_FEATURES,
  TRANSPORT_LUGGAGE,
  TRANSPORT_MODES,
  TRANSPORT_NAME,
  TRANSPORT_REFUNDS,
  TRANSPORT_STEPS,
} from "@/content/transport/marketing";
import { listServices } from "@/server/transport/queries";
import { BelowFold } from "@/components/marketing/page/below-fold";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  CtaBand,
  FaqSection,
  FeatureGrid,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { PageHero } from "@/components/marketing/page/page-hero";
import { SERVICE_ICONS } from "@/components/marketing/services/icons";

/** Live status comes from the transport services table, refreshed every 5 minutes. */
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: `Passenger transport | ${TRANSPORT_NAME}`,
  description:
    "Book bus, boat and flight tickets with JMS: verified operators, seat selection, wallet payment, QR tickets and live trip updates. Launching in Nigeria first.",
  path: "/services/passenger-transport",
  eyebrow: TRANSPORT_NAME,
});

const MODE_ICONS = { road: Bus, sea: Ship, air: Plane } as const;

export default async function PassengerTransportPage() {
  const services = await listServices();
  const liveModes = new Set(services.filter((s) => s.status === "active").map((s) => s.mode));

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[
          { name: "Services", href: "/services" },
          { name: "Passenger Transport", href: "/services/passenger-transport" },
        ]}
        eyebrow={TRANSPORT_NAME}
        title="Travel by road, sea or air with JMS."
        highlight={["road, sea or air"]}
        description="Book a seat with a verified operator, pay from your JMS wallet and board with a QR ticket on your phone. The same account you use to send parcels."
        image={SERVICE_IMAGES.highway}
        actions={[
          { href: "/app/ride", label: "Book a trip" },
          { href: "#modes", label: "See where we run" },
        ]}
      />

      {/* 2. Overview */}
      <Suspense fallback={<BelowFold />}>
        <SplitFeature
          id="overview"
          tone="white"
          eyebrow="Overview"
          title="Passenger travel, run like logistics."
          highlight={["run like logistics."]}
          body={
            <>
              <p>
                {TRANSPORT_NAME} brings the discipline JMS applies to parcels to passenger travel: every operator is
                verified, every seat is sold once, every naira is accounted for, and every trip can be followed from
                boarding to arrival.
              </p>
              <p>
                We start in Nigeria and open routes one at a time. A route goes on sale only after its operator,
                vehicles, crew and permits have been checked by JMS.
              </p>
            </>
          }
          image={SERVICE_IMAGES.phoneMap}
        />
      </Suspense>

      {/* 3. Modes with live status */}
      <Suspense>
        <FeatureGrid
          id="modes"
          eyebrow="Road, sea and air"
          title="Three ways to travel, one app."
          highlight={["one app."]}
          description="Each mode opens when its operators and routes have passed our checks."
          items={TRANSPORT_MODES.map((m) => ({
            icon: MODE_ICONS[m.mode],
            title: m.title,
            body: m.body,
            href: liveModes.has(m.mode) ? `/app/ride?mode=${m.mode}` : undefined,
            tag: liveModes.has(m.mode) ? "Booking open" : "Coming soon",
          }))}
        />
      </Suspense>

      {/* 4. How booking works */}
      <Suspense>
        <Steps
          id="how-it-works"
          tone="white"
          eyebrow="How it works"
          title="From search to seat in four steps."
          highlight={["four steps."]}
          steps={TRANSPORT_STEPS}
        />
      </Suspense>

      {/* 5. What you get */}
      <Suspense>
        <FeatureGrid
          id="features"
          tone="dark"
          eyebrow="What you get"
          title="Everything you expect from JMS, on the move."
          highlight={["on the move."]}
          items={TRANSPORT_FEATURES.map((f) => ({ icon: SERVICE_ICONS[f.icon], title: f.title, body: f.body }))}
        />
      </Suspense>

      {/* 6. Luggage and cargo */}
      <Suspense>
        <ChecklistColumns
          id="luggage"
          tone="white"
          eyebrow="Luggage and cargo"
          title="Know your allowance before you pay."
          highlight={["before you pay."]}
          columns={[
            { title: "With your ticket", items: TRANSPORT_LUGGAGE.included, kind: "do" },
            { title: "Booked separately", items: TRANSPORT_LUGGAGE.separate, kind: "dont" },
          ]}
          footer={
            <p className="text-slate-600">
              Sending goods rather than travelling with them?{" "}
              <Link href="/ship" className="font-medium text-blue-700 underline underline-offset-4">
                Get a shipping quote
              </Link>
              .
            </p>
          }
        />
      </Suspense>

      {/* 7. Cancellations and refunds */}
      <Suspense>
        <FeatureGrid
          id="refunds"
          eyebrow="Cancellations and refunds"
          title="Clear terms, refunds to your wallet."
          highlight={["refunds to your wallet."]}
          columns={4}
          items={TRANSPORT_REFUNDS.map((r) => ({ icon: SERVICE_ICONS[r.icon], title: r.title, body: r.body }))}
        />
      </Suspense>

      {/* 8. Safety and compliance */}
      <Suspense>
        <BlockSection
          id="safety"
          tone="white"
          eyebrow="Safety and compliance"
          title="Nobody carries passengers until we've checked."
          highlight={["we've checked."]}
          description="Licences, permits, insurance and inspections are verified for each mode and each place we operate, and they must stay in date."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
            {[
              "Operators are approved with their licences, insurance and a signed agreement with JMS",
              "Vehicles and vessels are approved with their papers before they can be scheduled",
              "Drivers and captains are approved with their licences and ID",
              "Routes open only once their permits are verified",
              "Expired documents stop scheduling and sales automatically",
              "Safety incidents reported by passengers go straight to the JMS operations team",
            ].map((item) => (
              <li key={item} className="flex gap-3 rounded-[20px] border border-slate-100 bg-white p-5 text-slate-700">
                <span
                  aria-hidden
                  className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success/10 text-xs font-bold text-[#11692f]"
                >
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 9. Partners */}
      <Suspense>
        <BlockSection
          id="partners"
          eyebrow="For operators"
          title="Sell your seats through JMS."
          highlight={["through JMS."]}
          description="Road and sea transport operators, airlines and accredited travel partners can apply. We verify your documents, agree commercial terms with you, and settle what you've earned on an agreed cycle with a full statement."
        >
          <div className="flex flex-wrap gap-3">
            <Link
              href="/partners/apply/operator"
              className="rounded-full bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Apply as an operator or travel partner
            </Link>
            <Link
              href="/partners/apply/driver"
              className="rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:border-blue-500"
            >
              Apply as a driver
            </Link>
          </div>
          <Callout title="Already shipping with JMS?">
            Your JMS account works for travel too. Sign in and open <strong>Book a Ride</strong> from your home screen.
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 10. FAQ */}
      <Suspense>
        <FaqSection
          tone="light"
          id="faq"
          eyebrow="FAQ"
          title="Passenger transport questions, answered."
          highlight={["answered."]}
          faqs={TRANSPORT_FAQS}
        />
      </Suspense>

      {/* 11. CTA */}
      <CtaBand
        id="transport-cta"
        title="Your next trip starts in the JMS app."
        highlight="in the JMS app."
        body="Sign in or create a free account, top up your wallet and book the next departure."
        actions={[
          { href: "/app/ride", label: "Book a trip" },
          { href: "/signup", label: "Create an account" },
        ]}
      />
    </main>
  );
}
