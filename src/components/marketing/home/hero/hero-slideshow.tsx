"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bike, Package, Pause, Plane, Play, ScanLine, Ship, Truck, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { HeroSlide } from "@/lib/content/schema";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { Button } from "@/components/ui/button";
import { HORIZON_HEIGHT, HORIZON_PATH, HorizonGround, horizonAt } from "@/components/marketing/horizon/arc";
import { PhotoStage } from "@/components/marketing/horizon/photo-stage";
import { useReducedMotion } from "@/components/marketing/horizon/use-media";
import { initialSlideshow, mountedSlides, slideshowReducer } from "./slideshow-state";
import { useWords } from "@/components/marketing/words";

const SLIDE_MS = 7000;
const SWIPE_PX = 48;

function usePageVisible(): boolean {
  return React.useSyncExternalStore(
    (cb) => {
      document.addEventListener("visibilitychange", cb);
      return () => document.removeEventListener("visibilitychange", cb);
    },
    () => document.visibilityState === "visible",
    () => true,
  );
}

/**
 * Home hero (Phase 1A §1): full photographs over a curved horizon.
 *
 * A gold vehicle travels along the horizon from one stop to the next, one stop per slide,
 * and each new photo rises over the curve (PhotoStage). The vehicle's CSS animation is the
 * clock: pausing it (hidden tab, pointer on the track, keyboard focus in the hero, or the
 * pause button) pauses the slideshow, so the two can never drift apart. A slide only
 * becomes current once its photo has loaded (slideshow-state.ts). Reduced motion: no
 * autoplay and no travelling; the stops still switch slides.
 */
export function HeroSlideshow({ slides }: { slides: HeroSlide[] }) {
  const t = useWords();
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const [state, dispatch] = React.useReducer(slideshowReducer, slides.length, initialSlideshow);
  const [hoverTrack, setHoverTrack] = React.useState(false);
  const [focusWithin, setFocusWithin] = React.useState(false);
  const [userPaused, setUserPaused] = React.useState(false);
  const [announce, setAnnounce] = React.useState(false);
  const touchX = React.useRef<number | null>(null);

  const count = slides.length;
  const autoplay = !reduced && !userPaused && count > 1;
  const paused = !visible || hoverTrack || focusWithin || state.previous !== null;
  const current = slides[state.current]!;
  const photos = React.useMemo(() => slides.map((s) => ({ id: s.id, src: s.image })), [slides]);

  const userGo = (index: number) => {
    setAnnounce(true);
    dispatch({ type: "go", index });
  };
  const userStep = (delta: 1 | -1) => {
    setAnnounce(true);
    dispatch({ type: "step", delta });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, textarea, [role=dialog]")) return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    userStep(e.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="JMS services"
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        // WAI carousel pattern: stop rotating while keyboard focus is inside. Mouse and touch
        // clicks on the controls do not pause it.
        if ((e.target as HTMLElement).matches(":focus-visible")) setFocusWithin(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false);
      }}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        const end = e.changedTouches[0]?.clientX;
        if (start === null || end === undefined) return;
        const dx = end - start;
        if (Math.abs(dx) > SWIPE_PX) userStep(dx < 0 ? 1 : -1);
      }}
      className="relative isolate flex w-full flex-col overflow-hidden bg-navy-950 text-white lg:h-svh lg:min-h-[640px] lg:[--hero-ground:clamp(96px,14svh,132px)]"
    >
      {/* On phones the photo sits above the text; from 1024px it fills the hero down to the horizon. */}
      <div className="relative -z-10 h-[max(330px,50svh)] shrink-0 lg:absolute lg:inset-x-0 lg:top-0 lg:bottom-[var(--ground)] lg:h-auto lg:[--ground:var(--hero-ground)]">
        <PhotoStage
          photos={photos}
          mounted={mountedSlides(state, autoplay)}
          current={state.current}
          previous={state.previous}
          sizes="100vw"
          priority
          onReady={(index, ready) => dispatch({ type: ready ? "loaded" : "unloaded", index })}
          onSettled={() => dispatch({ type: "settled" })}
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 z-10 h-40 bg-gradient-to-b from-navy-950/70 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-0 z-10 hidden bg-[linear-gradient(75deg,rgba(6,18,46,0.94)_0%,rgba(6,18,46,0.74)_36%,rgba(6,18,46,0)_74%)] lg:block"
        />
        {/* The ground: covers the photo's lower edge on the same curve as the track. */}
        <HorizonGround />
      </div>
      <p className="sr-only">
        {t("Background photo:")} {current.alt}.
      </p>

      <div className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col items-start justify-end gap-5 px-5 pt-4 pb-14 max-lg:order-last md:px-10 lg:gap-6 lg:px-14 lg:pt-28 lg:pb-8">
        <h1 className="flex min-h-[calc(var(--text-hero)*2.95)] items-start text-hero leading-[0.98] font-extrabold tracking-[-0.035em] text-balance md:min-h-[calc(var(--text-hero)*1.98)] md:max-w-[12em] lg:min-h-0 lg:items-end lg:text-[clamp(3rem,5vw,5.25rem)]">
          <span>
            <span className="sr-only">{t("JMS Courier & Logistics.")} </span>
            <Headline key={current.id} text={current.headline} still={reduced || state.loaded.length === 0} />
          </span>
        </h1>
        <p className="min-h-[3.25em] max-w-[780px] text-base leading-relaxed text-pretty text-white/85 md:text-lg lg:min-h-0">
          {current.sub}
        </p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-start">
          <Button asChild variant="gold" size="lg" arrow className="justify-between">
            <Link href="/ship">{t("Send a package")}</Link>
          </Button>
        </div>
        {/* In the flow on small screens. On large ones it stands in the middle of the ground,
            under the crown of the curve. */}
        <TrackField className="lg:absolute lg:bottom-[clamp(20px,3.4svh,34px)] lg:left-1/2 lg:z-10 lg:w-[min(560px,42vw)] lg:-translate-x-1/2" />
      </div>

      <div className="shrink-0 max-lg:-mt-px">
        <HorizonTrack
          slides={slides}
          current={state.current}
          autoplay={autoplay}
          paused={paused}
          runKey={`${state.current}-${state.previous === null}`}
          onPick={userGo}
          onHover={setHoverTrack}
          onEnd={() => dispatch({ type: "advance" })}
        />
        <div className="mx-auto flex h-14 w-full max-w-[1680px] items-center justify-between gap-4 px-5 md:px-10 lg:h-[var(--hero-ground)] lg:items-end lg:justify-end lg:px-14 lg:pb-[clamp(20px,3.4svh,34px)]">
          <p className="font-display text-lg font-bold tracking-[-0.01em] lg:hidden">{current.eyebrow}</p>
          {count > 1 && !reduced ? (
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              className="grid size-10 shrink-0 place-items-center rounded-full border border-white/30 transition-colors outline-none hover:bg-white hover:text-navy-950 focus-visible:ring-2 focus-visible:ring-white"
              aria-label={userPaused ? "Play slideshow" : "Pause slideshow"}
            >
              {userPaused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
            </button>
          ) : null}
        </div>
      </div>

      <div aria-live={announce || !autoplay ? "polite" : "off"} aria-atomic className="sr-only">
        {t("Slide")} {state.current + 1} of {count}: {current.eyebrow}. {current.headline}
      </div>
    </section>
  );
}

/** The longest half that fits on one line beside the photo. */
const HALF = 24;

/**
 * The headline in its two halves, broken at a pause: "Wherever it needs to go, / we'll get it
 * there." One without a pause near its middle is left whole, and wraps evenly.
 */
export function headlineLines(text: string): string[] {
  const middle = text.length / 2;
  const [cut] = [...text.matchAll(/[.,!?]\s+/g)]
    .map((m) => m.index + m[0].length)
    .filter((at) => at <= HALF + 1 && text.length - at <= HALF)
    .sort((x, y) => Math.abs(x - middle) - Math.abs(y - middle));
  return cut ? [text.slice(0, cut).trim(), text.slice(cut)] : [text];
}

/** Word by word. The first slide's is still, so it paints with the page. */
function Headline({ text, still }: { text: string; still: boolean }) {
  // Decided once per slide: a photo finishing its download must not restart the words.
  const [animate] = React.useState(!still);
  let n = 0;
  return headlineLines(text).map((line) => (
    // On a phone the halves flow together: there is no room to give each its own line.
    <React.Fragment key={line}>
      <span className="md:block">
        {animate
          ? line.split(" ").map((word, i) => (
              <React.Fragment key={i}>
                {i ? " " : null}
                <span className="lift-word">
                  <span style={{ ["--i" as string]: n++ }}>{word}</span>
                </span>
              </React.Fragment>
            ))
          : line}
      </span>{" "}
    </React.Fragment>
  ));
}

/** Tracking is the most common reason to visit, so it is in the hero itself. */
function TrackField({ className }: { className?: string }) {
  const t = useWords();
  const router = useRouter();
  const id = React.useId();
  const [error, setError] = React.useState<string | null>(null);
  return (
    <form
      noValidate
      className={cn("flex w-full min-w-0 flex-col gap-2 sm:w-[420px]", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const tid = normaliseTrackingId(String(new FormData(e.currentTarget).get("trackingId") ?? ""));
        if (tid) router.push(`/track/${tid}`);
        else setError("Tracking IDs look like JMS-NG-NG-000431.");
      }}
    >
      <div className="flex h-13 items-center rounded-full border border-white/35 bg-navy-950/60 pr-1.5 pl-5 transition-colors focus-within:border-white focus-within:ring-[3px] focus-within:ring-white/25">
        <label htmlFor={id} className="sr-only">
          {t("Track a parcel by its ID")}
        </label>
        <ScanLine aria-hidden className="mr-3 size-5 shrink-0 text-gold-400" />
        <input
          id={id}
          name="trackingId"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="JMS-NG-NG-000431"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={() => setError(null)}
          className="min-w-0 flex-1 bg-transparent font-mono text-[15px] text-white uppercase outline-none placeholder:text-white/65"
        />
        <button
          type="submit"
          className="h-10 shrink-0 rounded-full bg-white px-5 text-[15px] font-semibold text-navy-950 transition-colors outline-none hover:bg-gold-400 focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          {t("Track")}
        </button>
      </div>
      <p
        id={`${id}-error`}
        role="alert"
        className={cn("pl-5 text-sm text-gold-400 lg:absolute lg:-top-6 lg:left-0", !error && "sr-only")}
      >
        {error}
      </p>
    </form>
  );
}

/** What travels along the horizon for each service. Slides come from the CMS, so by name. */
const VEHICLES: [RegExp, LucideIcon][] = [
  [/air|international/i, Plane],
  [/sea|ocean/i, Ship],
  [/local|same.?day/i, Bike],
  [/road|nationwide|freight/i, Truck],
  [/hub|track/i, ScanLine],
];
const vehicleFor = (name: string) => VEHICLES.find(([match]) => match.test(name))?.[1] ?? Package;

/** The slideshow's controls and its clock: a stop per slide along the horizon. */
function HorizonTrack({
  slides,
  current,
  autoplay,
  paused,
  runKey,
  onPick,
  onHover,
  onEnd,
}: {
  slides: HeroSlide[];
  current: number;
  autoplay: boolean;
  paused: boolean;
  /** Restarts the journey when it changes. */
  runKey: string;
  onPick: (index: number) => void;
  onHover: (over: boolean) => void;
  onEnd: () => void;
}) {
  const stop = (i: number) => (slides.length === 1 ? 50 : 6 + (88 * i) / (slides.length - 1));
  const from = stop(current);
  // After the last stop it drives over the edge, and starts again from the first.
  const to = current === slides.length - 1 ? 108 : stop(current + 1);
  const Vehicle = vehicleFor(slides[current]!.eyebrow);
  const journey = {
    ["--x0" as string]: from,
    ["--y0" as string]: horizonAt(from),
    ["--x1" as string]: to,
    ["--y1" as string]: horizonAt(to),
    ["--slide-ms" as string]: `${SLIDE_MS}ms`,
    animationPlayState: paused ? "paused" : "running",
  };
  return (
    <div
      className={cn("horizon-track relative max-lg:-mt-[clamp(40px,8vw,128px)]", HORIZON_HEIGHT)}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    >
      <svg
        aria-hidden
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        <path
          d={HORIZON_PATH}
          fill="none"
          stroke="rgb(255 255 255 / 0.4)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div aria-hidden className="horizon-trail" style={journey}>
        <svg viewBox="0 0 100 10" preserveAspectRatio="none">
          <path
            d={HORIZON_PATH}
            fill="none"
            stroke="var(--gold-500)"
            strokeWidth={3}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div
        key={`leg-${runKey}`}
        aria-hidden
        data-moving={autoplay || undefined}
        className="horizon-leg"
        style={journey}
      />
      <ol aria-label="Choose a slide">
        {slides.map((slide, i) => (
          <li key={slide.id} className="absolute" style={{ left: `${stop(i)}%`, top: `${horizonAt(stop(i))}%` }}>
            <button
              type="button"
              onClick={() => onPick(i)}
              aria-label={`Slide ${i + 1}: ${slide.eyebrow}`}
              aria-current={i === current ? "true" : undefined}
              className="group grid h-11 w-[8.4vw] max-w-16 min-w-7 -translate-1/2 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
            >
              <span
                className={cn(
                  "size-2.5 rounded-full ring-4 ring-navy-950 transition-[scale,background-color] duration-300 group-hover:scale-150",
                  i <= current ? "bg-gold-500" : "bg-white",
                )}
              />
              {/* The name of each stop, hanging from the curve. */}
              <span
                className={cn(
                  "absolute top-[calc(50%+16px)] left-1/2 hidden w-[8.2vw] max-w-[128px] -translate-x-1/2 text-center text-[clamp(11px,0.95vw,14px)] leading-tight font-semibold text-balance transition-colors duration-300 lg:block",
                  i === current ? "text-gold-400" : "text-white/70 group-hover:text-white",
                )}
              >
                {slide.eyebrow}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <span
        key={runKey}
        aria-hidden
        data-moving={autoplay || undefined}
        className="horizon-vehicle pointer-events-none"
        style={journey}
        onAnimationEnd={onEnd}
      >
        <span className="grid size-11 -translate-1/2 place-items-center rounded-full bg-gold-500 text-navy-950 shadow-[0_0_0_6px_rgb(242_169_0/0.25)] lg:size-14">
          <Vehicle className="size-5 lg:size-6" />
        </span>
      </span>
    </div>
  );
}
