import { Suspense } from "react";
import Link from "next/link";
import { BellRing, CloudOff, Download, Home, Mail, ScanLine, Smartphone } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { milestonesFor, STATUS_META, MILESTONES } from "@/lib/tracking/statuses";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import { BlockSection, CtaBand, FaqSection, SplitFeature, TableSection } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { InstallCta } from "@/components/marketing/home/install-cta";
import { TrackSearch } from "@/components/marketing/network/track-search";
import {
  ExceptionExplainer,
  MilestoneExplainer,
  PushNote,
  TrackChannels,
  VisibilityTable,
} from "@/components/marketing/network/tracking-sections";

export const metadata = pageMetadata({
  title: "Track a parcel",
  eyebrow: "Tracking",
  path: "/track",
  description:
    "Track your JMS parcel with its tracking ID. See every milestone from booking to delivery, what each status means, and how to get updates by push, SMS or WhatsApp.",
});

const FAQS = [
  {
    question: "Where do I find my tracking ID?",
    answer:
      "Your tracking ID is on your booking receipt, in the confirmation email and SMS, and on the shipping label. It looks like JMS-NG-NG-000431. Merchants can also see it in their business dashboard.",
  },
  {
    question: "My tracking hasn't changed for a while. Is something wrong?",
    answer:
      "Not always. Parcels moving between cities or countries can travel for some time between scans. If your parcel has passed its estimated delivery date or shows an exception status, contact support with your tracking ID.",
  },
  {
    question: "Why can't I see the delivery address or the rider's phone number?",
    answer:
      "The public tracking page only shows status, city-level scans and the estimated delivery date, so anyone with the ID can check progress without seeing personal details. Sign in as the sender, receiver or merchant to see the full detail.",
  },
  {
    question: "Can a tracking event be changed?",
    answer:
      "No. Tracking events are permanent. If something was scanned by mistake, a new event is added with the reason, so the history always shows what happened.",
  },
  {
    question: "Do I get notified automatically?",
    answer:
      "Yes. Each milestone triggers a notification by in-app message, push, SMS or email, depending on your notification settings. Install the JMS app to get push notifications on your phone.",
  },
  {
    question: "What should I do if my parcel is held at customs?",
    answer:
      "Watch for an email or SMS from JMS explaining what customs needs, usually an invoice, an ID or payment of duties. Send what is asked as soon as you can so clearance continues. Our support team can help.",
  },
];

export default function TrackPage() {
  const international = milestonesFor({ international: true });
  const domestic = new Set(milestonesFor({ international: false }));

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero with the tracking input */}
      <PageHero
        crumbs={[{ name: "Track", href: "/track" }]}
        eyebrow="Track a parcel"
        title="Where's my parcel? Find out in seconds."
        highlight={["in seconds."]}
        description="Enter your JMS tracking ID to see the latest status, the cities it has passed through and when it should arrive."
        image={{
          src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
          alt: "A delivery route traced on a smartphone map",
        }}
      >
        <Suspense fallback={<div className="h-[148px] w-full max-w-3xl rounded-[28px] bg-white" aria-hidden />}>
          <TrackSearch />
        </Suspense>
      </PageHero>

      {/* 2. Anatomy of a tracking ID */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="tracking-id"
          tone="white"
          eyebrow="Your tracking ID"
          title="One ID, from pickup to doorstep."
          highlight={["One ID"]}
          description="Every JMS shipment gets one tracking ID at booking. It never changes, whichever partner, hub or rider handles your parcel along the way."
        >
          <div className="flex flex-col gap-6">
            <p
              aria-label="Example tracking ID: JMS-NG-GH-000125"
              className="flex flex-wrap items-center gap-2 font-mono text-2xl font-semibold text-slate-900 md:text-4xl"
            >
              <span className="rounded-xl bg-blue-700 px-3 py-1.5 text-white">JMS</span>
              <span aria-hidden>-</span>
              <span className="rounded-xl bg-accent px-3 py-1.5 text-blue-700">NG</span>
              <span aria-hidden>-</span>
              <span className="rounded-xl bg-gold-100 px-3 py-1.5 text-[#6b3f00]">GH</span>
              <span aria-hidden>-</span>
              <span className="rounded-xl bg-slate-100 px-3 py-1.5">000125</span>
            </p>
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["JMS", "Every JMS tracking ID starts with JMS."],
                ["Origin country", "Where the parcel starts, as a two-letter country code. NG is Nigeria."],
                ["Destination country", "Where it is going. NG-NG means a domestic shipment within Nigeria."],
                ["Sequence", "Six digits unique to your shipment."],
              ].map(([term, body]) => (
                <div key={term} className="flex flex-col gap-2 rounded-[24px] border border-slate-100 bg-slate-50 p-5">
                  <dt className="font-display font-bold text-slate-900">{term}</dt>
                  <dd className="text-slate-600">{body}</dd>
                </div>
              ))}
            </dl>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
              {[
                { icon: Mail, text: "On your booking email and SMS" },
                { icon: ScanLine, text: "On the label, as a barcode and QR code" },
                { icon: Smartphone, text: "In your JMS account, under Shipments" },
              ].map((w) => (
                <li key={w.text} className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-slate-900">
                  <w.icon aria-hidden className="size-5 shrink-0 text-blue-700" />
                  {w.text}
                </li>
              ))}
            </ul>
          </div>
        </BlockSection>
      </Suspense>

      {/* 3. The 8 milestones */}
      <Suspense>
        <MilestoneExplainer tone="dark" />
      </Suspense>

      {/* 4. Domestic vs international stages */}
      <Suspense>
        <TableSection
          id="journeys"
          eyebrow="Domestic and international"
          title="Which stages your shipment goes through."
          highlight={["your shipment"]}
          description="Shipments within Nigeria skip export customs. International shipments clear customs on the way out and on arrival."
          caption="Milestones for domestic and international shipments"
          columns={["Milestone", "Within Nigeria", "International"]}
          rows={international.map((m) => ({
            key: m,
            cells: [
              `${MILESTONES.indexOf(m) + 1}. ${STATUS_META[m].label}`,
              domestic.has(m) ? "Yes" : "Not needed",
              m === "at_destination_hub" ? "Yes, including import customs" : "Yes",
            ],
          }))}
        />
      </Suspense>

      {/* 5. Exceptions */}
      <Suspense>
        <ExceptionExplainer />
      </Suspense>

      {/* 6. SMS and WhatsApp */}
      <Suspense>
        <TrackChannels />
      </Suspense>

      {/* 7. Install the app */}
      <Suspense>
        <SplitFeature
          id="install"
          eyebrow="Install the JMS app"
          title="Get a push the moment your parcel moves."
          highlight={["the moment your parcel moves"]}
          body={
            <>
              <p>
                Install JMS from your browser in a few seconds. No app store needed, and it takes almost no space on
                your phone.
              </p>
              <div className="flex flex-wrap gap-3">
                <InstallCta />
              </div>
            </>
          }
          bullets={[
            <span key="push" className="inline-flex gap-2">
              <BellRing aria-hidden className="mt-0.5 size-4 shrink-0" /> Push notifications at every milestone
            </span>,
            <span key="home" className="inline-flex gap-2">
              <Home aria-hidden className="mt-0.5 size-4 shrink-0" /> Opens from your home screen like any other app
            </span>,
            <span key="offline" className="inline-flex gap-2">
              <CloudOff aria-hidden className="mt-0.5 size-4 shrink-0" /> Shows your last-viewed shipments even offline
            </span>,
            <span key="scan" className="inline-flex gap-2">
              <Download aria-hidden className="mt-0.5 size-4 shrink-0" /> Scan a label&apos;s QR code to track it
            </span>,
          ]}
          image={{
            src: "/images/hero/golden-hour-package-handoff.jpg",
            alt: "A courier handing a parcel to a customer at her door",
          }}
        />
      </Suspense>

      {/* 8. Who sees what */}
      <Suspense>
        <BlockSection
          id="privacy"
          tone="white"
          eyebrow="Privacy"
          title="Anyone with the ID sees progress. Only you see the details."
          highlight={["Only you see the details."]}
          description="Share your tracking link freely. Personal details stay behind sign-in for the sender, the receiver and the merchant."
        >
          <VisibilityTable />
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <div className="lg:flex-1">
              <PushNote />
            </div>
            <Button asChild variant="outline" arrow className="w-fit">
              <Link href="/login?next=/app">Sign in to your account</Link>
            </Button>
          </div>
        </BlockSection>
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          id="track-faq"
          eyebrow="Tracking FAQ"
          title="Questions about tracking."
          highlight={["tracking"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 10. Support CTA */}
      <CtaBand
        id="track-cta"
        title="Need help with a delivery? Talk to a real person."
        highlight="Talk to a real person."
        body={`${brand.tagline} Have your tracking ID ready and our support team will take it from there.`}
        actions={[
          { href: "/contact", label: "Contact support" },
          { href: "/support", label: "Help centre" },
        ]}
      />
    </main>
  );
}
