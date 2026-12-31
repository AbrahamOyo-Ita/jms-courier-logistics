import Link from "next/link";

import { BUSINESS_FEATURES, BUY_AND_SHIP_STEPS, SAMPLE_API_REQUEST } from "@/content/home";
import { siteUrl } from "@/lib/config/brand";
import type { Ticket } from "@/lib/labels/ticket";
import { MILESTONES, STATUS_META, type Milestone } from "@/lib/tracking/statuses";
import { qrSvg } from "@/server/content/qr";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { FramePhoto } from "@/components/marketing/horizon/frame-photo";
import { Section } from "@/components/marketing/section";
import { ShippingTicket } from "@/components/shipping/shipping-ticket";
import { AppPanel } from "./app-panel";
import { InstallCta } from "./install-cta";
import { Journey } from "./journey";

/** One parcel, used to show how tracking reads. One photo per scan. */
const EXAMPLE_ID = "JMS-NG-GH-000125";
const EXAMPLE_SCANS: Record<Milestone, { time: string; place: string; image: string }> = {
  booked: { time: "2 Mar, 09:14", place: "Lagos", image: "/images/hero/golden-route-on-a-smartphone-map.jpg" },
  collected: { time: "2 Mar, 11:40", place: "Lagos", image: "/images/hero/blue-and-gold-courier-at-golden-hour.jpg" },
  at_origin_hub: { time: "2 Mar, 14:05", place: "Lagos", image: "/images/hero/warehouse-worker-scanning-package.jpg" },
  export_cleared: {
    time: "3 Mar, 10:30",
    place: "Lagos",
    image: "/images/hero/warehouse-operations-in-golden-light.jpg",
  },
  in_transit: {
    time: "3 Mar, 12:10",
    place: "Lagos to Accra",
    image: "/images/hero/sunset-cargo-apron-operations.jpg",
  },
  at_destination_hub: { time: "3 Mar, 19:25", place: "Accra", image: "/images/hero/dusk-cargo-loading-operation.jpg" },
  out_for_delivery: { time: "4 Mar, 08:50", place: "Accra", image: "/images/hero/golden-hour-delivery-ride.jpg" },
  delivered: { time: "4 Mar, 10:12", place: "Accra", image: "/images/hero/golden-hour-package-handoff.jpg" },
};

/** §11 Live tracking: one example parcel, scan by scan, as the page scrolls. */
export function TrackingShowcase() {
  return (
    <section
      aria-labelledby="tracking-heading"
      data-field="dark"
      suppressHydrationWarning
      className="relative bg-navy-950"
    >
      <Journey
        stops={MILESTONES.map((m) => ({
          id: m,
          label: STATUS_META[m].label,
          description: STATUS_META[m].description,
          ...EXAMPLE_SCANS[m],
        }))}
        header={
          <div className="flex flex-col items-start gap-5 lg:flex-row lg:items-end lg:justify-between">
            <h2
              id="tracking-heading"
              className="max-w-[22ch] text-display font-extrabold tracking-[-0.035em] text-balance"
            >
              Know where your package is, always.
            </h2>
            <Button asChild arrow variant="gold" size="lg" className="max-lg:hidden">
              <Link href="/track">Track a parcel</Link>
            </Button>
          </div>
        }
        route={{
          from: "Lagos",
          to: "Accra",
          id: EXAMPLE_ID,
          service: "Air Express",
        }}
      />
    </section>
  );
}

/** §12 Business: the sample request on the left prints the label on the right. */
export function BusinessBand() {
  return (
    <Section labelledBy="business-heading" tone="white">
      <div className="flex flex-col gap-14 md:gap-24">
        <SectionHeading
          headingId="business-heading"
          title="Ship hundreds of orders in minutes."
          description="A business account is built for merchants and teams that ship every day. Upload a spreadsheet, or let your shop send each order to us and print the label it gets back."
          actions={
            <div className="flex flex-wrap gap-3">
              <Button asChild arrow size="lg">
                <Link href="/signup/business">Open a business account</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/business/developers">Read the API docs</Link>
              </Button>
            </div>
          }
        />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-12 lg:gap-10">
          <PrintedLabel />
          <ul className="flex flex-col justify-end gap-7 lg:col-span-5 lg:col-start-8">
            {BUSINESS_FEATURES.map((f) => (
              <li key={f.title} className="border-t border-slate-900/15 pt-6">
                <h3 className="font-display text-2xl leading-tight font-bold tracking-[-0.02em]">{f.title}</h3>
                <p className="mt-1 leading-relaxed text-slate-600">{f.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}

/** The request and the label carry the same order, so the picture explains the product. */
function PrintedLabel() {
  return (
    <div className="print-host lg:col-span-6">
      <figure className="relative z-10 rounded-[28px] bg-navy-950 text-white">
        <figcaption className="flex items-center justify-between gap-4 px-7 pt-6 text-sm text-white/75">
          Your system sends the order
          <span className="font-mono text-xs">Test key</span>
        </figcaption>
        <pre
          className="overflow-x-auto px-7 pt-4 pb-7 text-[13px] leading-relaxed"
          tabIndex={0}
          aria-label="Sample API request"
        >
          <code className="font-mono text-white/90">
            {SAMPLE_API_REQUEST.split("\n").map((line, i) => (
              <span key={i} className="block">
                {i === 0 ? (
                  <>
                    <span className="text-gold-400">POST</span>
                    {line.slice(4)}
                  </>
                ) : (
                  line || " "
                )}
              </span>
            ))}
          </code>
        </pre>
        {/* The printer's slot. */}
        <div aria-hidden className="mx-7 h-2.5 rounded-full bg-black/70 shadow-[inset_0_1px_3px_rgb(0_0_0/0.8)]" />
        <div aria-hidden className="h-5" />
      </figure>
      <div className="-mt-5 overflow-hidden px-3 pb-8 sm:px-7">
        <ShippingTicket
          ticket={SAMPLE_TICKET}
          qr={qrSvg(`${siteUrl()}/track/${SAMPLE_TICKET.trackingId}`)}
          className="print-label rounded-t-none pt-6"
        />
      </div>
    </div>
  );
}

/** The order in the sample request, as the ticket it prints. */
const SAMPLE_TICKET: Ticket = {
  trackingId: "JMS-NG-NG-000431",
  tier: "standard",
  pieces: 1,
  from: { city: "Lagos", name: "Ada Store" },
  to: { city: "Abuja", name: "T. Bello" },
  weightKg: 1.2,
  size: "30 × 20 × 10 cm",
  reference: "ORDER-1042",
  handover: "pickup",
  marks: ["keep_dry", "this_way_up", "handle_with_care"],
};

/** §13 Buy & Ship. */
export function BuyAndShip() {
  return (
    <Section labelledBy="buyship-heading" className="overflow-x-clip">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-12 lg:gap-10">
        <FramePhoto
          src="/images/hero/golden-hour-container-port.jpg"
          alt="Container ship berthed beneath port cranes at sunset"
          sizes="(min-width: 1024px) 42vw, 100vw"
          className="aspect-[4/3] lg:col-span-5 lg:aspect-auto"
          imageClassName="object-[70%_50%]"
        />
        <div className="flex flex-col gap-12 lg:col-span-7">
          <SectionHeading
            headingId="buyship-heading"
            layout="stack"
            title="Shop overseas stores. We bring it home."
            description="Some stores won't ship to Nigeria or Ghana, or won't take your card. Send us the link and we handle the purchase and the delivery."
          />
          <ol className="route-host flex flex-col gap-9">
            <span aria-hidden />
            <span aria-hidden className="route-line" />
            {BUY_AND_SHIP_STEPS.map((s) => (
              <li key={s.title}>
                <h3 className="font-display text-2xl leading-tight font-bold tracking-[-0.02em]">{s.title}</h3>
                <p className="mt-1 max-w-[56ch] leading-relaxed text-slate-600">{s.body}</p>
              </li>
            ))}
          </ol>
          <Button asChild arrow size="lg" className="w-fit">
            <Link href="/services/buy-and-ship">Start a Buy & Ship request</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}

/** §14 Install the JMS app, in one screen. */
export function InstallApp({ url }: { url: string }) {
  return (
    <section
      aria-labelledby="install-heading"
      data-field="light"
      suppressHydrationWarning
      className="bg-slate-50 px-3 py-4 md:px-4"
    >
      <AppPanel>
        <h2
          id="install-heading"
          className="font-display text-[clamp(1.85rem,4.3vw,4.1rem)] leading-[1.02] font-extrabold tracking-[-0.035em]"
        >
          Your shipments,
          <br /> on your home screen.
        </h2>
        <p className="mt-4 max-w-[58ch] leading-relaxed text-white/85 md:text-lg lg:mt-5">
          Install JMS straight from your browser. There&apos;s nothing to download from an app store, and it updates
          itself.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-5 lg:mt-8">
          <InstallCta />
          <div className="hidden items-center gap-4 md:flex">
            <div
              role="img"
              aria-label={`QR code that opens ${url}`}
              className="size-[108px] shrink-0 rounded-[20px] bg-white p-[13px] text-navy-950 [&_svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qrSvg(url) }}
            />
            <p className="max-w-[24ch] text-sm leading-snug text-white/85">
              Or scan with your phone to open JMS there.
            </p>
          </div>
        </div>
        <p className="mt-5 max-w-[58ch] text-sm leading-relaxed text-white/75">
          On iPhone, open this page in Safari, tap Share, then Add to Home Screen. Notifications need iOS 16.4 or later.
        </p>
      </AppPanel>
    </section>
  );
}
