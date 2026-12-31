import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Package, Plane, Ship, Truck } from "lucide-react";

import { brand } from "@/lib/config/brand";
import type { PartnerLogo, Stat } from "@/lib/content/schema";
import { WORLD, type LiveMapModel } from "@/lib/network/live-map-view";
import { cn } from "@/lib/utils";
import { highlightPhrases } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/marketing/horizon/count-up";
import { NetworkGlobe } from "@/components/marketing/horizon/network-globe";
import { pageText } from "@/server/content/page-text";
import { PhotoPanels, type PhotoPanel } from "./photo-panels";

/** §3 Partner and carrier logos (CMS): a grey marquee that pauses on hover; each logo turns full colour. Only real logos show, so there is no strip until JMS adds one. */
export function LogoMarquee({ logos }: { logos: PartnerLogo[] }) {
  const real = logos.filter((l) => l.logoUrl);
  if (real.length === 0) return null;
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-4 pr-4 md:gap-6 md:pr-6">
      {real.map((l) => {
        const img = (
          <Image
            src={l.logoUrl!}
            alt={hidden ? "" : l.name}
            width={180}
            height={56}
            className="h-10 w-auto object-contain opacity-60 grayscale transition duration-300 group-hover/logo:opacity-100 group-hover/logo:grayscale-0 group-focus-visible/logo:opacity-100 group-focus-visible/logo:grayscale-0 motion-reduce:transition-none"
          />
        );
        return (
          <li key={l.id} className="flex h-16 w-44 shrink-0 items-center justify-center md:w-52">
            {l.href && !hidden ? (
              <a
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group/logo flex h-full w-full items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {img}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span className="group/logo flex h-full w-full items-center justify-center">{img}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
  return (
    <section aria-label="Partners and carriers" data-field="white" className="relative bg-white py-8 md:py-10">
      <div className="group relative flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
        <div
          className="flex animate-marquee group-hover:[animation-play-state:paused] motion-reduce:animate-none"
          style={{ ["--marquee-duration" as string]: "45s" }}
        >
          {row(false)}
          {row(true)}
        </div>
      </div>
    </section>
  );
}

const STATEMENT =
  "JMS is a global logistics partner that moves your goods by road, air and sea: door to door across Nigeria and on to the world, on time and without damage.";

/**
 * §2 Statement, beside the network on a globe, in exactly one screen. On large screens the
 * section holds still for a moment while each word lights up (see .ink and .hold in
 * marketing.css).
 */
export async function Statement({ model }: { model: LiveMapModel }) {
  const t = await pageText("home");
  let index = 0;
  return (
    <section aria-labelledby="who-we-are" data-field="dark" className="hold relative bg-navy-950 text-white">
      <div className="hold-stage relative overflow-clip">
        <div className="mx-auto grid h-full w-full max-w-[1680px] grid-cols-[minmax(0,1fr)] content-center items-center gap-x-10 gap-y-7 px-5 pt-24 pb-16 md:px-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:px-14 lg:pt-[92px] lg:pb-10">
          <h2 id="who-we-are" className="sr-only">
            Who we are
          </h2>
          <p className="ink max-w-[23ch] font-display text-[clamp(1.45rem,min(6.6vw,3.5svh),2.4rem)] leading-[1.1] font-extrabold tracking-[-0.035em] text-white [--ink-pale:#7485ad] max-lg:mx-auto max-lg:max-w-[30ch] max-lg:text-center lg:text-[clamp(2rem,min(3.9vw,7.4svh),4.6rem)] lg:leading-[1.05]">
            {highlightPhrases(t(STATEMENT), [
              "global logistics partner",
              "road, air and sea",
              "on time",
              "without damage",
            ]).flatMap((part) =>
              // Keep the spaces: they separate this phrase from its neighbours.
              part.text
                .split(/(\s+)/)
                .filter(Boolean)
                .map((word) =>
                  /^\s+$/.test(word) ? (
                    " "
                  ) : (
                    <span
                      key={index}
                      className={part.highlighted ? "text-gold-400" : undefined}
                      style={{ ["--i" as string]: index++ }}
                    >
                      {word}
                    </span>
                  ),
                ),
            )}
          </p>
          {model.views.length ? <NetworkGlobe model={model} className="min-w-0" /> : null}
        </div>
      </div>
    </section>
  );
}

const WAYS: PhotoPanel[] = [
  {
    href: "/services/road-freight",
    title: "Road",
    body: "Parcels, pallets and full loads across cities, states and land borders.",
    image: "/images/hero/golden-sunrise-highway-big-rig.jpg",
    focus: "70% 50%",
    cta: "Ship by road",
  },
  {
    href: "/services/air-express",
    title: "Air",
    body: "Urgent documents and parcels on the fastest connection available.",
    image: "/images/hero/sunset-cargo-apron-operations.jpg",
    focus: "78% 50%",
    cta: "Ship by air",
  },
  {
    href: "/services/sea-cargo",
    title: "Sea",
    body: "Large and heavy cargo, priced by volume, with customs paperwork handled.",
    image: "/images/hero/golden-hour-container-port.jpg",
    focus: "72% 50%",
    cta: "About sea cargo",
  },
];

/** Counted from the live map: where JMS delivers, not only what can be booked online. */
function networkFigures(model: LiveMapModel) {
  const served = new Set(model.cities.places.flatMap((p) => (p.open && p.shape ? [p.shape] : [])));
  const states = [...served].filter((iso) => iso.startsWith("NG-") && iso !== "NG-FC").length;
  const world = model.views.find((v) => v.id === WORLD);
  const countries = world ? world.places.filter((p) => p.open).length : model.views.length;
  return [
    {
      value: states,
      label: `${states === 1 ? "state" : "states"} in Nigeria${served.has("NG-FC") ? ", and Abuja" : ""}`,
    },
    { value: countries, label: countries === 1 ? "country" : "countries" },
  ].filter((f) => f.value > 0);
}

/**
 * §4 The three ways JMS moves goods, then the proof underneath. Parcels delivered is a CMS
 * stat; the others are counted from the network.
 */
export function ThreeWays({ stat, model }: { stat: Stat | undefined; model: LiveMapModel }) {
  const figures = [...(stat ? [{ value: stat.value, label: stat.label.toLowerCase() }] : []), ...networkFigures(model)];
  return (
    <section aria-labelledby="ways-heading" data-field="white" className="relative bg-white pt-3 md:pt-4">
      <h2 id="ways-heading" className="sr-only">
        Three ways to move your goods: road, air and sea
      </h2>
      <PhotoPanels panels={WAYS} />
      <div className="mx-auto flex max-w-[1560px] flex-col gap-14 px-5 pt-14 pb-28 md:gap-20 md:px-10 md:pt-20 md:pb-44 lg:px-14">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-12 lg:gap-10">
          <p className="max-w-[24ch] font-display text-display font-extrabold tracking-[-0.03em] text-balance text-slate-900 lg:col-span-7">
            {brand.lines.partner}
          </p>
          <div className="flex flex-col items-start gap-7 lg:col-span-5">
            <p className="max-w-[46ch] text-xl leading-relaxed text-slate-600">
              We plan every shipment around two things: getting it there on time, and getting it there in one piece. It
              is tracked at every step, and we tell you before you have to ask.
            </p>
            <Button asChild arrow>
              <Link href="/about">Know About Us</Link>
            </Button>
          </div>
        </div>
        {figures.length ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:flex lg:justify-between lg:gap-10">
            {figures.map((f, i) => (
              <div
                key={f.label}
                className={cn("flex flex-col-reverse justify-end gap-4", i === 0 && "max-lg:col-span-2")}
              >
                <dt className="text-lg leading-snug font-medium text-slate-600 first-letter:uppercase">{f.label}</dt>
                <dd
                  className={cn(
                    "font-display font-extrabold tracking-[-0.055em] tabular-nums",
                    i === 0
                      ? "text-[clamp(4.5rem,11vw,10rem)] leading-[0.92] text-blue-700"
                      : "text-[clamp(3rem,11vw,10rem)] leading-[0.92] text-slate-900",
                  )}
                >
                  <CountUp value={f.value} />
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}

/**
 * §6 The promise on a moving gold band. Decorative (the words repeat the tagline), so it is
 * hidden from assistive tech and said once for screen readers.
 */
export function PromiseBand() {
  const words = [
    { word: "Fast", Icon: Plane },
    { word: "Reliable", Icon: Truck },
    { word: "Secure", Icon: Package },
    { word: "Anywhere", Icon: Ship },
    { word: "Anytime", Icon: Plane },
  ];
  const run = () => (
    <div className="flex shrink-0 items-center gap-[0.32em] pr-[0.32em]">
      {words.map(({ word, Icon }) => (
        <React.Fragment key={word}>
          <span>{word}</span>
          <Icon strokeWidth={1.75} className="size-[0.72em] shrink-0" />
        </React.Fragment>
      ))}
    </div>
  );
  return (
    <section
      aria-label="Our promise"
      data-field="gold"
      className="relative z-10 overflow-hidden bg-gold-500 py-4 text-navy-950 md:py-6"
    >
      <p className="sr-only">
        {brand.lines.pillars} {brand.lines.anytime}
      </p>
      <div
        aria-hidden
        className="flex font-display text-[clamp(2.75rem,7.5vw,7rem)] leading-[1.05] font-extrabold tracking-[-0.045em] whitespace-nowrap"
      >
        <div
          className="flex animate-marquee motion-reduce:animate-none"
          style={{ ["--marquee-duration" as string]: "38s" }}
        >
          {run()}
          {run()}
        </div>
      </div>
    </section>
  );
}
