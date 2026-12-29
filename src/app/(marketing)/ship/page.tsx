import { Suspense } from "react";
import Link from "next/link";
import { Bike, Building2, Check, MapPin, Navigation } from "lucide-react";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { formatTransit, transitWindowByTier } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META } from "@/lib/network/types";
import { getNetwork, getOffices } from "@/server/network/repository";
import { BEFORE_BOOKING, CUSTOMS_POINTS, INSURANCE, PACKAGING_TIPS, SHIP_FAQS } from "@/content/services/pages";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { QuickQuote } from "@/components/marketing/home/quick-quote";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  Steps,
} from "@/components/marketing/page/blocks";
import { PageHero } from "@/components/marketing/page/page-hero";
import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { SERVICE_ICONS } from "@/components/marketing/services/icons";
import { SelectedQuote, SignInToBook } from "@/components/marketing/services/selected-quote";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Get a quote and ship",
  eyebrow: "Ship goods",
  path: "/ship",
  description:
    "Get an instant JMS quote for local, nationwide and international delivery. Compare every service on your route, see the full price breakdown, then sign in to book.",
});

export default async function ShipPage() {
  const [net, offices] = await Promise.all([getNetwork(), getOffices()]);
  const windows = transitWindowByTier(net);
  const cityNames = Object.fromEntries(net.cities.map((c) => [c.id, c.name]));
  const anyPlaceholder = [...windows.values()].some((w) => w.placeholder);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Ship goods", href: "/ship" }]}
        eyebrow="Ship goods"
        title="Price it in seconds. Ship it with confidence."
        highlight={["Ship it with confidence."]}
        description="Enter where it's going and how big it is. We'll show every service on your route with its full price and delivery window, worked out by the same engine used at checkout."
        image={{
          src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
          alt: "Hand holding a phone showing a delivery route, with a parcel on the table",
        }}
        actions={[
          { href: "#calculator", label: "Start your quote" },
          { href: "/pricing", label: "How pricing works" },
        ]}
      />

      {/* 2. Quote calculator */}
      <Suspense fallback={<BelowFold />}>
        <Section id="calculator" labelledBy="calculator-heading" tone="white" className="scroll-mt-28">
          <div className="flex flex-col gap-10">
            <SectionHeading
              headingId="calculator-heading"
              eyebrow="Quote calculator"
              title="Your route, your parcel, your price."
              highlight={["your price."]}
              description="Only routes we serve today are listed. If yours is missing, ask to be notified when it opens."
            />
            <Suspense>
              <SelectedQuote cityNames={cityNames} />
            </Suspense>
            <Suspense>
              <QuickQuote options={quoteFormOptions(net)} />
            </Suspense>
          </div>
        </Section>
      </Suspense>

      {/* 3. Service tiers explained */}
      <Suspense>
        <BlockSection
          id="tiers"
          eyebrow="Service tiers"
          title="What your quote results mean."
          highlight={["quote results"]}
          description="Each result is one service level on your route. Windows below cover all live routes for that level; your quote shows the window for your route."
        >
          {anyPlaceholder ? (
            <PlaceholderBadge className="w-fit">
              [PLACEHOLDER transit times: awaiting JMS confirmation]
            </PlaceholderBadge>
          ) : null}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {SERVICE_TIERS.map((t) => {
              const w = windows.get(t);
              const meta = TIER_META[t];
              return (
                <li key={t} className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                  <h3 className="font-display text-lg font-bold text-slate-900">{meta.label}</h3>
                  <p className="text-slate-600">{meta.description}</p>
                  <p className="mt-auto text-sm text-slate-600">
                    Window:{" "}
                    <span className="font-mono font-semibold text-slate-900">
                      {w ? formatTransit(w.min, w.max) : "Coming soon"}
                    </span>
                  </p>
                </li>
              );
            })}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 4. What you need before booking */}
      <Suspense>
        <ChecklistColumns
          id="before-booking"
          tone="white"
          eyebrow="Before you book"
          title="Have these ready and booking takes minutes."
          highlight={["takes minutes."]}
          columns={BEFORE_BOOKING.map((c) => ({ title: c.title, items: c.items }))}
          footer={
            <Callout title="Why we ask for ID">
              International shipments need the sender&apos;s ID for customs. We store it securely and only staff who
              need it can see it.
            </Callout>
          }
        />
      </Suspense>

      {/* 5. Packaging tips */}
      <Suspense>
        <Steps
          id="packaging"
          eyebrow="Packaging tips"
          title="Pack it once, pack it right."
          highlight={["pack it right."]}
          steps={PACKAGING_TIPS}
          footer={
            <p className="text-slate-600">
              Not sure about an item?{" "}
              <Link href="/legal/prohibited-items" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                Check the prohibited items list
              </Link>
              .
            </p>
          }
        />
      </Suspense>

      {/* 6. Customs and duties */}
      <Suspense>
        <BlockSection
          id="customs"
          tone="dark"
          eyebrow="Customs and duties"
          title="Shipping across a border? Here's what to expect."
          highlight={["what to expect."]}
          description="International shipments clear customs in the destination country. We prepare the paperwork; customs decides the duties."
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-4">
            {CUSTOMS_POINTS.map((p, i) => (
              <li key={p.title} className="flex flex-col gap-3 rounded-[24px] border border-white/10 bg-white/5 p-6">
                <span aria-hidden className="font-mono text-sm text-gold-400">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-display text-lg font-bold text-white">{p.title}</h3>
                <p className="leading-relaxed text-white/75">{p.body}</p>
              </li>
            ))}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 7. Drop-off vs pickup, with offices */}
      <Suspense>
        <BlockSection
          id="handover"
          eyebrow="Drop-off or pickup"
          title="Hand it over the way that suits you."
          highlight={["the way that suits you."]}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            {[
              {
                icon: Bike,
                title: "Pickup",
                points: [
                  "A verified rider collects from your door",
                  "You're notified when the rider is on the way and when it's collected",
                  "Best when you're busy or sending something heavy",
                ],
              },
              {
                icon: Building2,
                title: "Drop-off",
                points: [
                  "Bring the parcel to a JMS office",
                  "Weighed and measured in front of you",
                  "Best when you're nearby or want to confirm the price on the spot",
                ],
              },
            ].map((o) => (
              <div key={o.title} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                <h3 className="flex items-center gap-3 font-display text-xl font-bold text-slate-900">
                  <span className="grid size-11 place-items-center rounded-2xl bg-accent text-blue-700">
                    <o.icon aria-hidden className="size-5" />
                  </span>
                  {o.title}
                </h3>
                <ul className="flex flex-col gap-2.5 text-slate-700">
                  {o.points.map((p) => (
                    <li key={p} className="flex gap-2.5">
                      <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-blue-600" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-4">
            <h3 className="font-display text-xl font-bold text-slate-900">Drop-off offices</h3>
            {offices.length ? (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
                {offices.map((o) => (
                  <li key={o.id} className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                    <p className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                      <MapPin aria-hidden className="size-5 text-blue-700" />
                      {o.name}
                    </p>
                    <address className="text-slate-600 not-italic">{o.address}</address>
                    <p className="text-sm text-slate-600">
                      Opening hours: {o.hours ?? <PlaceholderBadge>[PLACEHOLDER: opening hours]</PlaceholderBadge>}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/network/offices/${o.slug}`}>Office details</Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm">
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
            ) : (
              <p className="text-slate-600">Drop-off offices will be listed here. For now, book a pickup.</p>
            )}
            <p className="text-sm text-slate-600">
              More drop-off points are added as our network grows.{" "}
              <Link href="/network" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                See the network
              </Link>
              .
            </p>
          </div>
        </BlockSection>
      </Suspense>

      {/* 8. Insurance */}
      <Suspense>
        <FeatureGrid
          id="insurance"
          tone="white"
          eyebrow="Insurance"
          title="Protect what matters."
          highlight={["what matters."]}
          description={INSURANCE.intro}
          items={INSURANCE.cards.map((c) => ({ icon: SERVICE_ICONS[c.icon], title: c.title, body: c.body }))}
          footer={
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {INSURANCE.pending.map((p) => (
                  <PlaceholderBadge key={p}>{p}</PlaceholderBadge>
                ))}
              </div>
              <p className="text-slate-600">
                Read the{" "}
                <Link href="/legal/claims-policy" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                  claims policy
                </Link>
                .
              </p>
            </div>
          }
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          tone="light"
          id="faq"
          eyebrow="FAQ"
          title="Before you ship."
          highlight={["ship."]}
          faqs={SHIP_FAQS}
        />
      </Suspense>

      {/* 10. Sign in to book */}
      <section id="ship-cta" aria-labelledby="ship-cta-heading" className="mx-3 my-3 md:mx-4 md:my-4">
        <div className="relative overflow-hidden rounded-[28px] bg-navy-900 px-6 py-16 text-white md:px-12 md:py-20">
          <div aria-hidden className="absolute -top-32 -right-24 size-[420px] rounded-full bg-blue-700/50 blur-3xl" />
          <div aria-hidden className="absolute -bottom-40 -left-20 size-[380px] rounded-full bg-gold-500/15 blur-3xl" />
          <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
            <h2 id="ship-cta-heading" className="text-display font-extrabold text-balance">
              Happy with the price? <span className="text-gold-400">Sign in and book.</span>
            </h2>
            <p className="max-w-xl text-lg text-white/80">
              Sign in or create a free account to add addresses, pay and get your tracking ID. Your quote comes with
              you.
            </p>
            <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <Suspense
                fallback={
                  <Button asChild size="lg" variant="white" arrow>
                    <Link href="/login?next=%2Fship">Sign in to book</Link>
                  </Button>
                }
              >
                <SignInToBook />
              </Suspense>
              <Button asChild size="lg" variant="gold">
                <Link href="/signup">Create an account</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
