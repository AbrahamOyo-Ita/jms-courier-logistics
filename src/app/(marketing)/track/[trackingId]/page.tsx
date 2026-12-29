import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileText, Headphones, LifeBuoy, PackageSearch, ShieldCheck, Truck } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { getPublicTracking } from "@/server/tracking/public-tracking";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import { BlockSection, CtaBand, FaqSection, FeatureGrid } from "@/components/marketing/page/blocks";
import { TrackSearch } from "@/components/marketing/network/track-search";
import { TrackingNotFound, TrackingResult } from "@/components/marketing/network/tracking-result";
import { SmsOptIn } from "@/components/marketing/network/sms-optin";
import {
  ExceptionExplainer,
  MilestoneExplainer,
  VisibilityTable,
} from "@/components/marketing/network/tracking-sections";

/** Tracking status must be fresh on every visit. */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ trackingId: string }> };

function decode(raw: string): string {
  try {
    return decodeURIComponent(raw).slice(0, 64);
  } catch {
    return raw.slice(0, 64);
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { trackingId } = await params;
  const id = normaliseTrackingId(decode(trackingId));
  return pageMetadata({
    title: id ? `Tracking ${id}` : "Tracking result",
    eyebrow: "Tracking",
    path: `/track/${id ?? encodeURIComponent(decode(trackingId))}`,
    description: "Live status, city-level timeline and estimated delivery for a JMS shipment.",
    noIndex: true,
  });
}

const HELP = [
  {
    icon: LifeBuoy,
    title: "Help centre",
    body: "Answers about tracking, delivery, customs and payments.",
    href: "/support",
  },
  {
    icon: Headphones,
    title: "Contact support",
    body: "Call, email or send us a message with your tracking ID.",
    href: "/contact",
  },
  {
    icon: ShieldCheck,
    title: "Claims policy",
    body: "What to do if a parcel arrives damaged or goes missing.",
    href: "/legal/claims-policy",
  },
  {
    icon: FileText,
    title: "Shipping policy",
    body: "Delivery attempts, returns and cancellations.",
    href: "/legal/shipping-policy",
  },
  {
    icon: Truck,
    title: "Send a parcel",
    body: "Get an instant quote on any active JMS route.",
    href: "/ship",
  },
  {
    icon: PackageSearch,
    title: "How tracking works",
    body: "Your tracking ID, every status and how to get updates.",
    href: "/track",
  },
];

const FAQS = [
  {
    question: "Why does the page only show cities, not addresses?",
    answer:
      "Anyone with a tracking ID can open this page, so it shows only status, city-level scans and the estimated delivery date. Sign in as the sender, receiver or merchant to see addresses, rider contact and proof of delivery.",
  },
  {
    question: "The estimated delivery date has passed. What now?",
    answer:
      "Check the latest event for an exception such as a delivery attempt or address issue. If there is none, contact support with your tracking ID and we will check with the hub or rider.",
  },
  {
    question: "Can I change the delivery address from here?",
    answer:
      "Not from the public page. The sender can sign in to request a change, or contact support. Changes may not be possible once the parcel is out for delivery.",
  },
  {
    question: "How do I share this tracking page?",
    answer:
      "Copy the link from your browser and send it by SMS, WhatsApp or email. The person you share it with sees the same public view, with no personal details.",
  },
];

export default async function TrackingResultPage({ params }: Props) {
  const { trackingId: raw } = await params;
  const input = decode(raw);
  const id = normaliseTrackingId(input);
  // One canonical URL per shipment: /track/jms-ng-ng-000431 → /track/JMS-NG-NG-000431.
  if (id && id !== input) redirect(`/track/${id}`);

  const tracking = id ? await getPublicTracking(id) : null;
  const loginHref = `/login?next=${encodeURIComponent(`/track/${id ?? ""}`)}`;

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Track", href: "/track" },
          { name: id ?? "Result", href: `/track/${id ?? encodeURIComponent(input)}` },
        ]}
        eyebrow="Tracking result"
        title={id ? `Tracking ${id}` : "Tracking result"}
        highlight={id ? [id] : undefined}
        description={
          tracking
            ? "Live status, city-level timeline and estimated delivery. Personal details are only shown after sign-in."
            : "We check every tracking ID against live JMS shipment records. Nothing on this page is guessed."
        }
        image={{
          src: "/images/hero/golden-hour-delivery-ride.jpg",
          alt: "A JMS dispatch rider on a delivery at golden hour",
        }}
      />

      {/* 2. The result, or a clear not-found state */}
      {tracking ? (
        <TrackingResult tracking={tracking} loginHref={loginHref} />
      ) : (
        <TrackingNotFound input={input} valid={!!id} />
      )}

      {/* 3. Receiver SMS opt-in, only for a real shipment */}
      {tracking ? <SmsOptIn trackingId={tracking.trackingId} /> : null}

      {/* 4. Track another parcel */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="track-again"
          eyebrow="Track another parcel"
          title="Have another tracking ID?"
          highlight={["another"]}
          description="Dashes and capitals are optional. Recent IDs are remembered on this device only."
        >
          <Suspense fallback={<div className="h-[148px] w-full max-w-3xl rounded-[28px] bg-white" aria-hidden />}>
            <TrackSearch defaultValue={tracking ? "" : input} />
          </Suspense>
        </BlockSection>
      </Suspense>

      {/* 5. Public vs signed-in detail */}
      <Suspense>
        <BlockSection
          id="full-detail"
          tone="white"
          eyebrow="Full shipment detail"
          title="Sender, receiver or merchant? Sign in for everything."
          highlight={["Sign in for everything."]}
          description="Addresses, the rider's contact while out for delivery and the proof of delivery photo are only shown to the people on the shipment."
        >
          <VisibilityTable />
        </BlockSection>
      </Suspense>

      {/* 6. Milestones */}
      <Suspense>
        <MilestoneExplainer tone="dark" />
      </Suspense>

      {/* 7. Exceptions */}
      <Suspense>
        <ExceptionExplainer />
      </Suspense>

      {/* 8. Help links */}
      <Suspense>
        <FeatureGrid
          id="help"
          tone="white"
          eyebrow="Get help"
          title="Need a hand with this shipment?"
          highlight={["this shipment"]}
          items={HELP}
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          id="result-faq"
          eyebrow="Tracking FAQ"
          title="Common questions."
          highlight={["questions"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 10. CTA */}
      <CtaBand
        id="result-cta"
        title="Sending something next? We'll get it there."
        highlight="We'll get it there."
        body={brand.lines.global}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/contact", label: "Contact support" },
        ]}
      />
    </main>
  );
}
