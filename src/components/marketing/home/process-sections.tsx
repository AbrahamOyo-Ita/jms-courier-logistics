import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { HOW_IT_WORKS } from "@/content/home";
import { formatTransit } from "@/lib/network/serviceability";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Section } from "@/components/marketing/section";

/** §8 How it works: four steps on one line that is drawn as you scroll. */
export function HowItWorks() {
  return (
    <Section labelledBy="how-heading" tone="white">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col items-start gap-8 lg:sticky lg:top-32 lg:col-span-6 lg:self-start">
          <h2 id="how-heading" className="rise-in text-display font-extrabold text-balance">
            Four steps from your door to theirs.
          </h2>
          <div className="flex flex-wrap gap-3">
            <Button asChild arrow size="lg">
              <Link href="/ship">Start a booking</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/legal/prohibited-items">What can I send?</Link>
            </Button>
          </div>
        </div>
        <ol className="route-host flex flex-col gap-16 md:gap-24 md:[--rail:4rem] lg:col-span-6">
          <span aria-hidden />
          <span aria-hidden className="route-line" />
          {HOW_IT_WORKS.map((step, i) => (
            <li key={step.title} className="flex flex-col gap-4">
              <span
                aria-hidden
                className="font-display text-[clamp(5rem,9vw,8.5rem)] leading-[0.8] font-extrabold tracking-[-0.06em] text-blue-700"
              >
                {i + 1}
              </span>
              <h3 className="font-display text-title font-extrabold tracking-[-0.03em] text-slate-900">
                <span className="sr-only">Step {i + 1}: </span>
                {step.title}
              </h3>
              <p className="max-w-[44ch] text-lg leading-relaxed text-slate-600">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

export type TierWindow = { min: number; max: number; placeholder: boolean } | null;

type TierRow = {
  key: string;
  name: string;
  bestFor: string;
  mode: string;
  window: TierWindow;
  windowNote?: string;
  href: string;
  cta: string;
};

/** §9 Service tiers comparison. Transit windows come from the active routes, so they are never invented. */
export function TierComparison({
  air,
  road,
  sea,
  local,
}: {
  air: TierWindow;
  road: TierWindow;
  sea: TierWindow;
  local: TierWindow;
}) {
  const rows: TierRow[] = [
    {
      key: "air",
      name: "Air Express",
      bestFor: "Urgent parcels and documents across borders",
      mode: "Air",
      window: air,
      href: "/services/air-express",
      cta: "Ship by air",
    },
    {
      key: "road",
      name: "Road Freight",
      bestFor: "Heavier parcels and pallets at a lower cost",
      mode: "Road",
      window: road,
      href: "/services/road-freight",
      cta: "Ship by road",
    },
    {
      key: "sea",
      name: "Sea Cargo",
      bestFor: "Large, heavy cargo priced by volume",
      mode: "Sea",
      window: sea,
      href: "/services/sea-cargo",
      cta: "About sea cargo",
    },
    {
      key: "local",
      name: "Local Delivery",
      bestFor: "Same-city errands and deliveries",
      mode: "Dispatch bike or van",
      window: local,
      href: "/services/local-delivery",
      cta: "Book a rider",
    },
    {
      key: "buy",
      name: "Buy & Ship",
      bestFor: "Shopping from overseas stores that don't ship to you",
      mode: "Air or sea, after purchase",
      window: null,
      windowNote: "Store delivery time plus the international leg",
      href: "/services/buy-and-ship",
      cta: "Start a request",
    },
  ];
  const windowText = (r: TierRow) =>
    r.window ? formatTransit(r.window.min, r.window.max) : (r.windowNote ?? "Coming soon");

  return (
    <Section labelledBy="tiers-heading">
      <div className="flex flex-col gap-12 md:gap-20">
        <SectionHeading
          headingId="tiers-heading"
          title="Pick the speed and price that fit."
          description="Every service is scanned at each handover, and you can add cover for loss or damage when you book."
        />
        {/* One table at every size: rows stack into blocks on phones. */}
        <table className="w-full text-left max-lg:block">
          <caption className="sr-only">Comparison of JMS services</caption>
          <thead className="max-lg:sr-only">
            <tr className="border-b border-slate-900/15 text-sm text-slate-600">
              {["Service", "Best for", "Travels by", "Typical transit"].map((h) => (
                <th key={h} scope="col" className="pr-8 pb-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-lg:block max-lg:border-t max-lg:border-slate-900/15">
            {rows.map((r) => (
              <tr
                key={r.key}
                className="fill-rise-host group relative isolate border-b border-slate-900/15 transition-colors duration-300 focus-within:text-white hover:text-white max-lg:flex max-lg:flex-col max-lg:gap-2 max-lg:px-1 max-lg:py-6"
              >
                <th scope="row" className="fill-rise rounded-2xl py-1 pr-8 font-normal [--gutter:18px] lg:py-7">
                  <Link
                    href={r.href}
                    className="flex items-center justify-between gap-4 font-display text-[clamp(1.875rem,3.4vw,3.25rem)] leading-none font-extrabold tracking-[-0.04em] outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-gold-400"
                  >
                    {r.name}
                    <span className="sr-only">: {r.cta}</span>
                    <ArrowUpRight
                      aria-hidden
                      className="size-7 shrink-0 text-blue-700 group-focus-within:text-gold-400 group-hover:text-gold-400 lg:hidden"
                    />
                  </Link>
                </th>
                <td className="pr-8 leading-snug lg:max-w-[30ch] lg:py-7">{r.bestFor}</td>
                <td className="pr-8 max-lg:hidden lg:py-7">{r.mode}</td>
                <td className="text-lg font-semibold lg:py-7">
                  <span className="flex items-center justify-between gap-4">
                    {windowText(r)}
                    <ArrowUpRight
                      aria-hidden
                      className="size-8 shrink-0 text-gold-400 opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100 max-lg:hidden"
                    />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
