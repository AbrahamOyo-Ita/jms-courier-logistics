import { Suspense } from "react";
import { Globe2, MapPinned, Store } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { showPlaceholders } from "@/lib/content/visibility";
import { formatTransit, transitWindowByTier } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META } from "@/lib/network/types";
import { buildRouteRows } from "@/lib/network-pages/routes";
import { getCorridors, getNetwork, getOffices } from "@/server/network/repository";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  CtaBand,
  FaqSection,
  PlaceholderBadge,
  Steps,
  TableSection,
} from "@/components/marketing/page/blocks";
import { CoverageSection } from "@/components/marketing/home/coverage-section";
import { RoutesTable } from "@/components/marketing/network/routes-table";
import { RouteRequestForm } from "@/components/marketing/network/route-request-form";
import { OfficeCard } from "@/components/marketing/network/office-card";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Network and coverage",
  eyebrow: "Our network",
  path: "/network",
  description:
    "Where JMS delivers today: active routes by road and air across Nigeria and between Nigeria and Ghana, our offices, drop-off points and the corridors opening next.",
});

const FAQS = [
  {
    question: "Can I book a route that isn't in the table?",
    answer:
      "No. We only take bookings on active routes, so every shipment has a confirmed price, transit time and partner before you pay. Use the request form on this page and we'll email you when the route opens.",
  },
  {
    question: "Are the prices in the table final?",
    answer:
      "They are sample prices for a 1 kg parcel. Your exact price depends on weight, size and service, and is confirmed when the parcel is weighed at the hub. Duties and taxes for international shipments are extra.",
  },
  {
    question: "Do you collect from my door?",
    answer:
      "Yes, where pickup is offered on your route you can choose it when you book. You can also drop off at a JMS office.",
  },
  {
    question: "How do I know when a new corridor opens?",
    answer:
      "Request the route on this page and we'll email you. New corridors are also announced on our blog and newsletter.",
  },
];

export default async function NetworkPage() {
  const [net, offices, corridors] = await Promise.all([getNetwork(), getOffices(), getCorridors()]);
  const rows = buildRouteRows(net);
  const placeholders = showPlaceholders();
  const windows = transitWindowByTier(net);
  const cityById = new Map(net.cities.map((c) => [c.id, c]));
  const servedCities = new Set(rows.flatMap((r) => [r.originCityId, r.destinationCityId]));
  const comingSoon = corridors.filter((c) => c.status === "coming_soon");
  const activeCorridors = corridors.filter((c) => c.status === "active");

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Network", href: "/network" }]}
        eyebrow="Network and coverage"
        title="See exactly where we deliver today."
        highlight={["where we deliver"]}
        description={`${rows.length} active routes across ${servedCities.size} cities today, by road and air. Every route listed here can be booked online, with one tracking ID from pickup to doorstep.`}
        image={{
          src: "/images/hero/golden-sunrise-highway-big-rig.jpg",
          alt: "A cargo truck on an open highway at sunrise",
        }}
        actions={[
          { href: "#routes", label: "See active routes" },
          { href: "#request-route", label: "Request a route", variant: "glass" },
        ]}
      />

      {/* 2. Coverage map (same component as the home page) */}
      <Suspense fallback={<BelowFold />}>
        <CoverageSection net={net} offices={offices} corridors={corridors} showPlaceholderLabel={placeholders} />
      </Suspense>

      {/* 3. Active routes with filters */}
      <Suspense>
        <BlockSection
          id="routes"
          eyebrow="Active routes"
          title="Every route you can book today."
          highlight={["book today"]}
          description="Filter by where you're sending from, where it's going and the service you need. This is the same route list the quote form uses."
        >
          <RoutesTable rows={rows} showPlaceholderLabel={placeholders} />
        </BlockSection>
      </Suspense>

      {/* 4. Services and transit windows */}
      <Suspense>
        <TableSection
          id="services"
          tone="white"
          eyebrow="Services on our routes"
          title="Choose speed or savings on every lane."
          highlight={["speed or savings"]}
          caption="JMS service tiers with typical transit windows across active routes"
          columns={["Service", "How it moves", "Best for", "Typical transit"]}
          rows={SERVICE_TIERS.map((t) => {
            const w = windows.get(t);
            return {
              key: t,
              cells: [
                TIER_META[t].label,
                TIER_META[t].mode === "air" ? "Air" : TIER_META[t].mode === "sea" ? "Sea" : "Road",
                TIER_META[t].description,
                w ? (
                  <span key="w" className="flex flex-wrap items-center gap-2">
                    {formatTransit(w.min, w.max)}
                    {placeholders && w.placeholder ? <PlaceholderBadge>[PLACEHOLDER]</PlaceholderBadge> : null}
                  </span>
                ) : (
                  "Not on any active route yet"
                ),
              ],
            };
          })}
          footer={
            <p className="text-sm text-slate-600">
              Transit windows are typical times from collection or drop-off to delivery, not guarantees. International
              shipments can take longer if customs needs extra documents.
            </p>
          }
        />
      </Suspense>

      {/* 5. How a parcel moves through the network */}
      <Suspense>
        <Steps
          id="how-it-moves"
          tone="dark"
          eyebrow="How the network works"
          title="Hubs, partners and riders, run as one network."
          highlight={["run as one network"]}
          description="Operations are run centrally. Approved partner fleets carry the line haul and verified riders handle the first and last mile."
          steps={[
            {
              title: "Pickup or drop-off",
              body: "A verified rider collects from your door, or you drop off at a JMS office. The parcel is scanned on handover.",
            },
            {
              title: "Origin hub",
              body: "Checked in, weighed, measured and sorted for its route. The price is confirmed against the real weight.",
            },
            {
              title: "Line haul",
              body: "Moved by road or air with an approved partner. International parcels clear export and import customs.",
            },
            {
              title: "Destination and delivery",
              body: "Sorted at the destination hub and delivered by a rider, confirmed with a code, signature or photo.",
            },
          ]}
        />
      </Suspense>

      {/* 6. Offices and hubs */}
      <Suspense>
        <BlockSection
          id="offices"
          tone="white"
          eyebrow="Offices and hubs"
          title="Where to find us in person."
          highlight={["in person"]}
          description="Drop off parcels, pay, collect documents or speak to the team. More offices and hubs will be listed here as they are confirmed."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            {offices.map((o) => (
              <li key={o.id}>
                <OfficeCard
                  office={o}
                  city={cityById.get(o.cityId)}
                  showPlaceholderLabel={placeholders}
                  className="h-full bg-slate-50"
                />
              </li>
            ))}
            <li className="flex flex-col justify-center gap-3 rounded-[24px] border border-dashed border-slate-400/40 p-6 md:p-8">
              <h3 className="font-display text-xl font-bold text-slate-900">Hubs in other cities</h3>
              <p className="text-slate-600">
                Parcels travelling beyond our office cities are handled with approved partners. Hub addresses and hours
                will be published here once confirmed.
              </p>
              <PlaceholderBadge className="w-fit">[PLACEHOLDER: hub addresses and hours per city]</PlaceholderBadge>
            </li>
          </ul>
        </BlockSection>
      </Suspense>

      {/* 7. Drop-off points */}
      <Suspense>
        <BlockSection
          id="drop-off"
          eyebrow="Drop-off points"
          title="Prefer to drop off? Hand it in near you."
          highlight={["near you"]}
          description="Book online, print or show your label, and hand your parcel in at a JMS office or partner drop-off point."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
            {[
              {
                icon: Store,
                title: "Book and label",
                body: "Book online and choose drop-off. Bring the label, or show the QR code on your phone.",
              },
              {
                icon: MapPinned,
                title: "Hand it in",
                body: "Staff scan your parcel and check its weight. You get a receipt and the first tracking event straight away.",
              },
              {
                icon: Globe2,
                title: "Track it all the way",
                body: "From that scan onward your parcel shows on the tracking page, by city, to the doorstep.",
              },
            ].map((s) => (
              <div key={s.title} className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                <s.icon aria-hidden className="size-6 text-blue-700" />
                <h3 className="font-display text-lg font-bold text-slate-900">{s.title}</h3>
                <p className="text-slate-600">{s.body}</p>
              </div>
            ))}
          </div>
          <Callout title="Partner drop-off points">
            Today you can drop off at the JMS offices listed above. Partner drop-off locations and their opening hours
            will appear here as they are approved.{" "}
            <PlaceholderBadge>[PLACEHOLDER: drop-off point list, addresses and hours]</PlaceholderBadge>
          </Callout>
        </BlockSection>
      </Suspense>

      {/* 8. Corridors */}
      <Suspense>
        <BlockSection
          id="corridors"
          tone="white"
          eyebrow="Corridors"
          title="Open now, and opening next."
          highlight={["opening next"]}
          description="We open a corridor only when partners, customs processes and pricing are in place, so you can book it with confidence."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...activeCorridors, ...comingSoon].map((c) => (
              <li
                key={c.id}
                className={
                  c.status === "active"
                    ? "flex flex-col gap-3 rounded-[24px] bg-navy-900 p-6 text-white"
                    : "flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50 p-6"
                }
              >
                <span
                  className={
                    c.status === "active"
                      ? "w-fit rounded-full bg-gold-500 px-2.5 py-1 text-xs font-semibold text-navy-950"
                      : "w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                  }
                >
                  {c.status === "active" ? "Open now" : "Coming soon"}
                </span>
                <h3 className="font-display text-xl font-bold">{c.label}</h3>
                <p className={c.status === "active" ? "text-white/75" : "text-slate-600"}>
                  {c.status === "active"
                    ? "Book today. See the routes table for cities and services."
                    : "Not bookable yet. Request it below to hear first when it opens."}
                </p>
              </li>
            ))}
          </ul>
          {placeholders ? (
            <PlaceholderBadge className="w-fit">[PLACEHOLDER: launch dates for upcoming corridors]</PlaceholderBadge>
          ) : null}
        </BlockSection>
      </Suspense>

      {/* 9. Request a route */}
      <Suspense>
        <BlockSection
          id="request-route"
          eyebrow="Request a route"
          title="Don't see your route? Tell us where you ship."
          highlight={["Tell us where you ship."]}
          description="Requests help us decide which routes to open next. We'll email you once, when your route goes live."
        >
          <RouteRequestForm />
        </BlockSection>
      </Suspense>

      {/* 10. FAQ */}
      <Suspense>
        <FaqSection
          id="network-faq"
          eyebrow="Network FAQ"
          title="Questions about coverage."
          highlight={["coverage"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 11. CTA */}
      <CtaBand
        id="network-cta"
        title="Wherever it needs to go, we'll get it there."
        highlight="we'll get it there."
        body={brand.lines.global}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/business", label: "Ship as a business" },
        ]}
      />
    </main>
  );
}
