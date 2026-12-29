import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";

import { brand } from "@/lib/config/brand";
import type { PartnerLogo, Stat } from "@/lib/content/schema";
import { highlightPhrases } from "@/components/ui/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/eyebrow";

/** §2 Partner and carrier logos (CMS): grey marquee that pauses on hover; each logo turns full colour on hover. Hidden when there are none to show. */
export function LogoMarquee({ logos }: { logos: PartnerLogo[] }) {
  if (logos.length === 0) return null;
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-4 pr-4 md:gap-6 md:pr-6">
      {logos.map((l) => (
        <li key={l.id} className="flex h-16 w-44 shrink-0 items-center justify-center md:w-52">
          {l.logoUrl ? (
            (() => {
              // Grey by default; full colour on hover or keyboard focus.
              const img = (
                <Image
                  src={l.logoUrl}
                  alt={hidden ? "" : l.name}
                  width={180}
                  height={56}
                  className="h-10 w-auto object-contain opacity-60 grayscale transition duration-300 group-hover/logo:opacity-100 group-hover/logo:grayscale-0 group-focus-visible/logo:opacity-100 group-focus-visible/logo:grayscale-0 motion-reduce:transition-none"
                />
              );
              return l.href && !hidden ? (
                <a href={l.href} target="_blank" rel="noopener noreferrer" className="group/logo flex h-full w-full items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                  {img}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <span className="group/logo flex h-full w-full items-center justify-center">{img}</span>
              );
            })()
          ) : (
            <span className="flex h-12 w-full items-center justify-center rounded-xl border border-dashed border-slate-400 px-3 text-center font-mono text-[10px] leading-tight text-slate-600 uppercase">
              {l.name}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Partners and carriers" className="overflow-hidden py-8 md:py-10">
      <div className="group relative flex [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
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

/** §3 Statement. */
export function Statement() {
  return (
    <section aria-labelledby="who-we-are" className="py-16 md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 md:px-10 lg:grid-cols-[220px_1fr] lg:gap-16">
        <h2 id="who-we-are">
          <Eyebrow>Who we are</Eyebrow>
        </h2>
        <p className="font-display text-statement font-semibold text-slate-900">
          {highlightPhrases(STATEMENT, [
            "global logistics partner",
            "road, air and sea",
            "on time",
            "without damage",
          ]).map((p, i) =>
            p.highlighted ? (
              <span key={i} className="text-blue-500">
                {p.text}
              </span>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </p>
      </div>
    </section>
  );
}

/**
 * §4 Proof row. The stat card shows a CMS figure only when one is available; until JMS
 * supplies real figures it shows the coverage levels, which are facts.
 */
export function ProofRow({ stat }: { stat: Stat | undefined }) {
  return (
    <section aria-labelledby="proof-heading" className="pb-16 md:pb-24">
      <h2 id="proof-heading" className="sr-only">
        Why customers ship with JMS
      </h2>
      <div className="mx-auto grid max-w-[1440px] gap-4 px-5 md:grid-cols-2 md:px-10 lg:grid-cols-[1fr_1fr_1.15fr] lg:gap-5">
        <figure className="relative min-h-[420px] overflow-hidden rounded-[28px] bg-slate-100 md:row-span-2 lg:row-span-1">
          <Image
            src="/images/hero/blue-and-gold-courier-at-golden-hour.jpg"
            alt="JMS courier carrying a parcel from a branded delivery van"
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 768px) 50vw, 100vw"
            className="object-cover object-[30%_50%]"
          />
          <figcaption className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/90 p-4 text-sm font-medium text-slate-900 backdrop-blur">
            {brand.lines.anytime} Local, nationwide and international.
          </figcaption>
        </figure>

        <div className="flex flex-col justify-between gap-10 rounded-[28px] border border-slate-100 bg-white p-7 md:p-9">
          {stat ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold tracking-[0.14em] text-slate-600 uppercase">{stat.label}</p>
                {stat.placeholder ? <Badge variant="placeholder">[PLACEHOLDER]</Badge> : null}
              </div>
              <p className="font-display text-[clamp(4rem,9vw,7.5rem)] leading-none font-extrabold text-outline text-blue-700">
                {stat.placeholder ? "000" : stat.value}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold tracking-[0.14em] text-slate-600 uppercase">Road · Air · Sea</p>
              <p className="font-display text-[clamp(4rem,9vw,7.5rem)] leading-none font-extrabold text-outline text-blue-700">
                3
              </p>
            </>
          )}
          <p className="text-slate-600">
            {stat
              ? brand.lines.connection
              : "Ways to move your goods from one account: road, air and sea. Locally, nationwide and internationally."}
          </p>
        </div>

        <div className="flex flex-col justify-between gap-8 rounded-[28px] bg-navy-900 p-7 text-white md:col-span-1 md:p-9">
          <p className="text-lg leading-relaxed text-white/85">
            {brand.lines.partner} We plan every shipment around two things: getting it there on time, and getting it
            there in one piece.
          </p>
          <ul className="flex flex-col gap-3">
            {[
              "Safety of people and goods at every handover",
              "Tracked at every step, from pickup to doorstep",
              "Proactive updates by push, SMS and email",
            ].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-gold-500 text-navy-950">
                  <Check aria-hidden className="size-3.5" strokeWidth={3} />
                </span>
                <span className="text-white/90">{t}</span>
              </li>
            ))}
          </ul>
          <Button asChild variant="white" arrow className="w-fit">
            <Link href="/about">Know About Us</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * §6 Oversized marquee band. Purely decorative (the words repeat the tagline), so it
 * is hidden from assistive tech and the inline arrow is a mouse shortcut to /ship;
 * keyboard users reach the same page from the header and the quote section.
 */
export function MarqueeBand() {
  const words = ["Fast", "Reliable", "Secure", "Anywhere", "Anytime"];
  const run = () => (
    <div className="flex shrink-0 items-center gap-6 pr-6 md:gap-10 md:pr-10">
      {words.map((w, i) => (
        <span key={w} className="flex items-center gap-6 md:gap-10">
          {/* #7C889F on slate-50 is 3.4:1, enough for text this large. */}
          <span className={i % 2 ? "text-outline text-[#7C889F]" : "text-[#7C889F]"}>{w}</span>
          {i === 2 ? (
            <Link
              href="/ship"
              tabIndex={-1}
              className="grid size-16 shrink-0 place-items-center rounded-full bg-blue-700 text-white transition-transform hover:scale-105 md:size-24"
            >
              <ArrowUpRight className="size-7 md:size-10" />
            </Link>
          ) : (
            <span className="size-3 rounded-full bg-gold-500 md:size-4" />
          )}
        </span>
      ))}
    </div>
  );
  return (
    <section aria-label="Our promise" className="overflow-hidden py-10 md:py-16">
      <p className="sr-only">
        {brand.lines.pillars} {brand.lines.anytime}
      </p>
      <div
        aria-hidden
        className="flex font-display text-[clamp(4rem,12vw,10rem)] leading-none font-extrabold tracking-tight whitespace-nowrap"
      >
        <div
          className="flex animate-marquee motion-reduce:animate-none"
          style={{ ["--marquee-duration" as string]: "60s" }}
        >
          {run()}
          {run()}
        </div>
      </div>
    </section>
  );
}
