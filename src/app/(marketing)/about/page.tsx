import { Suspense } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Building2,
  Clock,
  Compass,
  Eye,
  Handshake,
  HeartHandshake,
  MapPin,
  Navigation,
  Scale,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
} from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { getMilestones, getStats, getTeam } from "@/server/content/repository";
import { getOffices } from "@/server/network/repository";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { Section } from "@/components/marketing/section";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  CtaBand,
  FeatureGrid,
  PlaceholderBadge,
  SplitFeature,
  TimelineSection,
} from "@/components/marketing/page/blocks";
import { SectionHeading } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "About JMS",
  eyebrow: "About us",
  path: "/about",
  description:
    "JMS Courier & Logistics is a global logistics partner moving goods by road, air and sea: locally, across Nigeria and internationally. Our story, mission, network model and team.",
});

const VALUES = [
  {
    icon: Clock,
    title: "On time",
    body: "We quote honest delivery windows and work to beat them, not to explain why we missed them.",
  },
  {
    icon: ShieldCheck,
    title: "Safe and secure",
    body: "Every handover is scanned and every delivery is confirmed with a code or a photo.",
  },
  {
    icon: Eye,
    title: "Open",
    body: "Prices are worked out the same way for everyone, and every tracking event is kept, never edited.",
  },
  {
    icon: HeartHandshake,
    title: "Here for you",
    body: "Real people answer by phone, WhatsApp and email, and they can see exactly what you see.",
  },
];

const SAFETY = [
  {
    icon: UserCheck,
    title: "Verified riders",
    body: "Riders submit ID, licence and vehicle papers. JMS staff approve every rider before their first job.",
  },
  {
    icon: Handshake,
    title: "Approved partners",
    body: "Courier and freight companies are reviewed and approved by JMS before they can carry a single parcel.",
  },
  {
    icon: Scale,
    title: "Prohibited goods screening",
    body: "Every item description is checked against our prohibited items list before payment is taken.",
  },
  {
    icon: BadgeCheck,
    title: "Proof of delivery",
    body: "Deliveries are confirmed with a one-time code, a signature or a photo, stored securely.",
  },
  {
    icon: ShieldCheck,
    title: "Protected data",
    body: "Addresses and contact details are visible only to the people who need them to deliver.",
  },
  {
    icon: Building2,
    title: "Audit trail",
    body: "Every action JMS staff take on a shipment or payment is logged: who, what, before, after and when.",
  },
];

export default async function AboutPage() {
  const [milestones, team, stats, offices] = await Promise.all([getMilestones(), getTeam(), getStats(), getOffices()]);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "About", href: "/about" }]}
        eyebrow="About JMS"
        title="More than a delivery service. A global logistics partner."
        highlight={["A global logistics partner."]}
        description="JMS Courier & Logistics moves goods by road, air and sea: across town, across Nigeria and across borders. One team, one tracking ID, from pickup to doorstep."
        image={{
          src: "/images/hero/golden-hour-container-port.jpg",
          alt: "Containers stacked at a port at golden hour",
        }}
        actions={[
          { href: "/ship", label: "Send a package" },
          { href: "/network", label: "See our network" },
        ]}
      />

      {/* 2. Story */}
      <Suspense fallback={<BelowFold />}>
        <SplitFeature
          id="story"
          tone="white"
          eyebrow="Our story"
          title="Built to make shipping simple, wherever it's going."
          highlight={["wherever it's going"]}
          body={
            <>
              <p>
                JMS started with a simple promise: {brand.tagline} Sending a parcel should not mean chasing phone calls,
                guessing prices or wondering where your goods are.
              </p>
              <p>
                Today JMS moves documents, parcels and cargo by road, air and sea, and runs its operations centrally so
                every shipment, wherever it starts, gets the same care and the same tracking.
              </p>
              <p>
                <PlaceholderBadge>
                  [PLACEHOLDER: founding year, founder story and first route, supplied by JMS]
                </PlaceholderBadge>
              </p>
            </>
          }
          image={{
            src: "/images/hero/golden-hour-package-handoff.jpg",
            alt: "A JMS courier handing a parcel to a customer",
          }}
        />
      </Suspense>

      {/* 3. Mission, vision, values */}
      <Suspense>
        <Section id="mission" labelledBy="mission-heading">
          <div className="flex flex-col gap-10">
            <SectionHeading
              headingId="mission-heading"
              eyebrow="Mission, vision and values"
              title="Global delivery. Local connection."
              highlight={["Local connection."]}
            />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
              <div className="flex flex-col gap-3 rounded-[24px] bg-navy-900 p-8 text-white">
                <Target aria-hidden className="size-7 text-gold-400" />
                <h3 className="font-display text-2xl font-bold">Our mission</h3>
                <p className="text-lg leading-relaxed text-white/80">
                  To move every package on time, safely and visibly, at a fair price that is clear before you pay.
                </p>
              </div>
              <div className="flex flex-col gap-3 rounded-[24px] bg-blue-700 p-8 text-white">
                <Compass aria-hidden className="size-7 text-gold-400" />
                <h3 className="font-display text-2xl font-bold">Our vision</h3>
                <p className="text-lg leading-relaxed text-white/85">
                  A customer anywhere in Nigeria can order goods from Accra, London, Dubai or Johannesburg and track
                  them all the way to the doorstep.
                </p>
              </div>
            </div>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {VALUES.map((v) => (
                <li key={v.title} className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                  <v.icon aria-hidden className="size-6 text-blue-700" />
                  <h3 className="font-display text-lg font-bold text-slate-900">{v.title}</h3>
                  <p className="leading-relaxed text-slate-600">{v.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      </Suspense>

      {/* 4. How the network works */}
      <Suspense>
        <BlockSection
          id="network-model"
          tone="dark"
          eyebrow="How our network works"
          title="We own the experience. Our partners add the reach."
          highlight={["add the reach"]}
          description="JMS is asset-light: we run the booking, pricing, tracking and customer care ourselves, and work with approved fleets and verified riders to move goods by road, air and sea."
        >
          <ol
            className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3"
            aria-label="The three layers of the JMS network"
          >
            {[
              {
                n: "01",
                title: "JMS",
                sub: "Customer experience and orchestration",
                points: [
                  "Quotes, booking and payment",
                  "One tracking ID per shipment",
                  "Routing, hubs and exceptions",
                  "Support and claims",
                ],
              },
              {
                n: "02",
                title: "Partner fleets",
                sub: "Line haul by road, air and sea",
                points: [
                  "Approved courier and freight companies",
                  "Trucks, air cargo and ocean freight",
                  "Scanned at every handover",
                  "Paid through JMS settlements",
                ],
              },
              {
                n: "03",
                title: "Verified riders",
                sub: "First and last mile",
                points: [
                  "ID, licence and vehicle checked",
                  "Pickups and doorstep delivery",
                  "Live location during jobs",
                  "Proof of delivery on every drop",
                ],
              },
            ].map((layer, i) => (
              <li
                key={layer.title}
                className="relative flex flex-col gap-4 rounded-[24px] border border-white/10 bg-white/5 p-6"
              >
                <span className="font-mono text-sm text-gold-400">{layer.n}</span>
                <h3 className="font-display text-2xl font-bold">{layer.title}</h3>
                <p className="text-white/70">{layer.sub}</p>
                <ul className="flex flex-col gap-2 text-white/85">
                  {layer.points.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-400" />
                      {p}
                    </li>
                  ))}
                </ul>
                {i < 2 ? (
                  <span
                    aria-hidden
                    className="absolute top-1/2 -right-4 z-10 hidden size-8 -translate-y-1/2 place-items-center rounded-full bg-gold-500 text-navy-950 lg:grid"
                  >
                    →
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </BlockSection>
      </Suspense>

      {/* 5. Milestones (CMS) */}
      <Suspense>
        {milestones.length ? (
          <TimelineSection
            id="milestones"
            eyebrow="Milestones"
            title="How far we've come."
            highlight={["come"]}
            items={milestones.map((m) => ({
              label: m.label,
              title: m.title,
              body: m.body,
              placeholder: m.placeholder,
            }))}
          />
        ) : null}
      </Suspense>

      {/* 6. Leadership (CMS) */}
      <Suspense>
        {team.length ? (
          <BlockSection
            id="team"
            tone="white"
            eyebrow="Leadership"
            title="The people behind every delivery."
            highlight={["every delivery"]}
          >
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {team.map((m) => (
                <li key={m.id} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
                  <span
                    aria-hidden
                    className="grid size-16 place-items-center rounded-full bg-blue-700 font-display text-xl font-bold text-white"
                  >
                    <Users className="size-7" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">{m.name}</h3>
                    <p className="text-sm font-medium text-blue-700">{m.role}</p>
                  </div>
                  <p className="text-slate-600">{m.bio}</p>
                  {m.placeholder ? <PlaceholderBadge>[PLACEHOLDER: team profile]</PlaceholderBadge> : null}
                </li>
              ))}
            </ul>
          </BlockSection>
        ) : null}
      </Suspense>

      {/* 7. Offices */}
      <Suspense>
        <BlockSection
          id="offices"
          eyebrow="Our offices"
          title="Visit us, drop off, or just say hello."
          highlight={["say hello"]}
          description="Operations are run centrally across our network. These are the offices where you can drop off parcels and speak to the team in person."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            {offices.map((o) => (
              <li key={o.id} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                <div className="flex items-center gap-3">
                  <MapPin aria-hidden className="size-6 text-blue-700" />
                  <h3 className="font-display text-xl font-bold text-slate-900">{o.name}</h3>
                </div>
                <address className="text-slate-600 not-italic">{o.address}</address>
                <p className="text-sm text-slate-600">
                  Opening hours: {o.hours ?? <PlaceholderBadge>[PLACEHOLDER: opening hours]</PlaceholderBadge>}
                </p>
                <PlaceholderBadge className="w-fit">[PLACEHOLDER: office photos]</PlaceholderBadge>
                <div className="flex flex-wrap gap-3">
                  <Button asChild variant="primary" arrow>
                    <Link href={`/network/offices/${o.slug}`}>Office details</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Navigation aria-hidden />
                      Directions
                    </a>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 8. Safety and compliance */}
      <Suspense>
        <FeatureGrid
          id="safety"
          tone="white"
          eyebrow="Safety and compliance"
          title="Trust is checked, not assumed."
          highlight={["checked"]}
          items={SAFETY}
          footer={
            <p className="text-slate-600">
              Read our{" "}
              <Link href="/legal/prohibited-items" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                prohibited items list
              </Link>{" "}
              and{" "}
              <Link href="/legal/claims-policy" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                claims policy
              </Link>
              .
            </p>
          }
        />
      </Suspense>

      {/* 9. Numbers (CMS) */}
      <Suspense>
        {stats.length ? (
          <BlockSection id="numbers" eyebrow="By the numbers" title="JMS in numbers." highlight={["numbers"]}>
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col-reverse gap-2 rounded-[24px] border border-slate-100 bg-white p-6"
                >
                  <dt className="text-slate-600">{s.label}</dt>
                  <dd className="font-display text-4xl font-extrabold text-slate-900">
                    {s.placeholder ? <PlaceholderBadge>{s.value}</PlaceholderBadge> : s.value}
                  </dd>
                </div>
              ))}
            </dl>
          </BlockSection>
        ) : null}
      </Suspense>

      {/* 10. Careers */}
      <Suspense>
        <SplitFeature
          id="careers"
          tone="dark"
          eyebrow="Careers"
          title="Help us deliver, anywhere in the world."
          highlight={["anywhere in the world"]}
          body={<p>We&apos;re building a team that cares about every parcel. See open roles and how we hire.</p>}
          image={{
            src: "/images/hero/warehouse-worker-scanning-package.jpg",
            alt: "A JMS team member scanning a package in the warehouse",
          }}
          actions={[
            { href: "/careers", label: "See open roles" },
            { href: "/partners/riders", label: "Become a rider" },
          ]}
        />
      </Suspense>

      {/* 11. Final CTA */}
      <CtaBand
        id="about-cta"
        title="Ready to send something? We'll get it there."
        highlight="We'll get it there."
        body={brand.lines.global}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/contact", label: "Talk to us" },
        ]}
      />
    </main>
  );
}
