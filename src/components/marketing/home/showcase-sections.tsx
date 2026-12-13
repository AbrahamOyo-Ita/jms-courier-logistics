import Link from "next/link";
import { Check, Code, Download, QrCode } from "lucide-react";

import { APP_FEATURES, BUSINESS_FEATURES, BUY_AND_SHIP_STEPS, SAMPLE_API_REQUEST } from "@/content/home";
import { MILESTONES, STATUS_META } from "@/lib/tracking/statuses";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Timeline, type TimelineEvent } from "@/components/ui/timeline";
import { Section } from "@/components/marketing/section";
import { InstallCta } from "./install-cta";
import { PhoneFrame } from "./phone-frame";

/** Example shipment for the mockup only. Labelled as an example on screen. */
const EXAMPLE_EVENTS: TimelineEvent[] = [
  { id: "e1", status: "booked", occurredAt: "2026-03-02T08:14:00Z", location: "Lagos" },
  { id: "e2", status: "collected", occurredAt: "2026-03-02T10:40:00Z", location: "Lagos" },
  { id: "e3", status: "at_origin_hub", occurredAt: "2026-03-02T13:05:00Z", location: "Lagos" },
  { id: "e4", status: "export_cleared", occurredAt: "2026-03-03T09:30:00Z", location: "Lagos" },
  { id: "e5", status: "in_transit", occurredAt: "2026-03-03T11:10:00Z", location: "Lagos → Accra" },
];

/** §11 Live tracking showcase. */
export function TrackingShowcase() {
  return (
    <Section labelledBy="tracking-heading">
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="flex flex-col gap-8">
          <div id="tracking-heading">
            <SectionHeading
              eyebrow="Live tracking"
              title="Know where your package is, always."
              highlight={["always"]}
              description="Every handover is scanned and added to your timeline. These are the milestones you will see, in order:"
            />
          </div>
          <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {MILESTONES.map((m, i) => (
              <li key={m} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-700/8 font-mono text-xs font-semibold text-blue-700">
                  {i + 1}
                </span>
                <span className="flex flex-col">
                  <span className="font-semibold text-slate-900">{STATUS_META[m].label}</span>
                  <span className="text-sm text-slate-600">{STATUS_META[m].description}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-slate-600">Customs clearance applies to international shipments only.</p>
          <Button asChild arrow size="lg" className="w-fit">
            <Link href="/track">Track a parcel</Link>
          </Button>
        </div>
        <PhoneFrame>
          <div className="flex h-full flex-col gap-4 px-5 pt-12 pb-6">
            <div className="flex items-center justify-between">
              <Logo className="h-6" />
              <Badge variant="placeholder">Example</Badge>
            </div>
            <div className="rounded-2xl bg-navy-900 p-4 text-white">
              <p className="text-xs text-white/70">Tracking ID</p>
              <p className="font-mono text-base font-semibold">JMS-NG-GH-000125</p>
              <p className="mt-2 text-sm text-white/85">Lagos → Accra · Air Express</p>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white p-4 [&_li]:animate-fade-up [&_li:nth-child(2)]:[animation-delay:120ms] [&_li:nth-child(3)]:[animation-delay:240ms] [&_li:nth-child(4)]:[animation-delay:360ms] [&_li:nth-child(5)]:[animation-delay:480ms] [&_li:nth-child(6)]:[animation-delay:600ms]">
              <Timeline
                events={EXAMPLE_EVENTS}
                expected={[...MILESTONES]}
                timeZone="Africa/Lagos"
                className="text-[13px]"
              />
            </div>
          </div>
        </PhoneFrame>
      </div>
    </Section>
  );
}

/** §12 Business solutions band. */
export function BusinessBand() {
  return (
    <Section labelledBy="business-heading" tone="dark">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div className="flex flex-col gap-8">
          <div id="business-heading">
            <SectionHeading
              tone="dark"
              eyebrow="For businesses"
              title="Ship hundreds of orders in minutes."
              highlight={["hundreds of orders"]}
              description="A business account is built for merchants and teams that ship every day."
            />
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {BUSINESS_FEATURES.map((f) => (
              <li key={f.title} className="flex gap-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-gold-500 text-navy-950">
                  <Check aria-hidden className="size-3.5" strokeWidth={3} />
                </span>
                <span className="flex flex-col">
                  <span className="font-semibold text-white">{f.title}</span>
                  <span className="text-sm text-white/75">{f.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="gold" arrow size="lg">
              <Link href="/signup/business">Open a business account</Link>
            </Button>
            <Button asChild variant="glass" size="lg">
              <Link href="/business/developers">
                <Code aria-hidden />
                Read the API docs
              </Link>
            </Button>
          </div>
        </div>
        <figure className="overflow-hidden rounded-3xl bg-navy-950 ring-1 ring-white/10">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <span className="flex gap-1.5" aria-hidden>
              <span className="size-3 rounded-full bg-white/20" />
              <span className="size-3 rounded-full bg-white/20" />
              <span className="size-3 rounded-full bg-white/20" />
            </span>
            <figcaption className="font-mono text-xs text-white/70">Sample request · test key</figcaption>
          </div>
          <pre
            className="overflow-x-auto p-5 text-[13px] leading-relaxed md:p-6"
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
        </figure>
      </div>
    </Section>
  );
}

/** §13 Buy & Ship spotlight. */
export function BuyAndShip() {
  return (
    <Section labelledBy="buyship-heading">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div id="buyship-heading">
            <SectionHeading
              eyebrow="Buy & Ship"
              title="Shop overseas stores. We bring it home."
              highlight={["We bring it home"]}
              description="Some stores won't ship to Nigeria or Ghana, or won't take your card. Send us the link and we handle the purchase and the delivery."
            />
          </div>
          <Button asChild arrow size="lg">
            <Link href="/services/buy-and-ship">Start a Buy & Ship request</Link>
          </Button>
        </div>
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {BUY_AND_SHIP_STEPS.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-4 rounded-3xl border border-slate-100 bg-white p-6">
              <span className="font-display text-5xl font-extrabold text-outline text-blue-700">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="font-display text-xl font-bold text-slate-900">{s.title}</h3>
              <p className="leading-relaxed text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

/** §14 Install the JMS app. */
export function InstallApp({ qrSvg, siteUrl }: { qrSvg: string; siteUrl: string }) {
  return (
    <Section labelledBy="install-heading" tone="white" className="overflow-hidden">
      <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div className="flex flex-col gap-8">
          <div id="install-heading">
            <SectionHeading
              eyebrow="The JMS app"
              title="Your shipments, on your home screen."
              highlight={["home screen"]}
              description="Install JMS straight from your browser. There's nothing to download from an app store, it takes a few seconds and it updates itself."
            />
          </div>
          <ul className="grid gap-5 sm:grid-cols-2">
            {APP_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <li key={f.title} className="flex gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-700/8 text-blue-700">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-semibold text-slate-900">{f.title}</span>
                    <span className="text-sm text-slate-600">{f.body}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-6">
            <InstallCta />
            <div className="hidden items-center gap-4 rounded-2xl border border-slate-100 p-3 md:flex">
              <div
                role="img"
                aria-label={`QR code that opens ${siteUrl}`}
                className="size-24 [&_svg]:h-full [&_svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className="flex max-w-[150px] flex-col gap-1 text-sm text-slate-600">
                <QrCode aria-hidden className="size-4 text-blue-700" />
                Scan with your phone camera to open JMS there.
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-600">
            On iPhone, install from Safari: Share, then Add to Home Screen. Notifications on iPhone need iOS 16.4 or
            later.
          </p>
        </div>
        <div className="relative flex justify-center gap-6">
          <PhoneFrame className="hidden w-[260px] translate-y-10 sm:block [&>div]:h-[520px]">
            <div className="flex h-full flex-col gap-3 bg-navy-900 px-5 pt-14 text-white">
              <p className="text-sm text-white/70">Good morning</p>
              <p className="font-display text-xl font-bold">Your shipments</p>
              {["Out for delivery", "In transit", "Delivered"].map((s, i) => (
                <div key={s} className="flex flex-col gap-1 rounded-2xl bg-white/[0.08] p-3">
                  <span className="font-mono text-xs text-white/70">JMS-NG-NG-00043{i + 1}</span>
                  <span className="text-sm font-semibold">{s}</span>
                </div>
              ))}
              <Badge variant="placeholder" className="mt-auto mb-6 w-fit">
                Example
              </Badge>
            </div>
          </PhoneFrame>
          <PhoneFrame className="w-[260px] [&>div]:h-[520px]">
            <div className="flex h-full flex-col gap-4 px-5 pt-14">
              <Logo className="h-6" />
              <div className="flex items-start gap-3 rounded-2xl bg-white p-3 shadow-soft">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-700 text-white">
                  <Download aria-hidden className="size-4" />
                </span>
                <span className="flex flex-col">
                  <span className="text-sm font-semibold text-slate-900">Out for delivery</span>
                  <span className="text-xs text-slate-600">Your parcel JMS-NG-NG-000431 is on its way to you.</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {["Send", "Track", "Scan", "Wallet"].map((a) => (
                  <span
                    key={a}
                    className="grid h-20 place-items-center rounded-2xl bg-white text-sm font-semibold text-slate-900 shadow-soft"
                  >
                    {a}
                  </span>
                ))}
              </div>
              <Badge variant="placeholder" className="mt-auto mb-6 w-fit">
                Example
              </Badge>
            </div>
          </PhoneFrame>
        </div>
      </div>
    </Section>
  );
}
