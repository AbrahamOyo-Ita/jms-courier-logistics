"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Pause, Play, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import type { HeroSlide } from "@/lib/content/schema";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { initialSlideshow, mountedSlides, slideshowReducer } from "./slideshow-state";

const SLIDE_MS = 6000;
const FADE_MS = 1200;
const SWIPE_PX = 48;

function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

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
 * Home hero (Phase 1A §1). Crossfading photo slideshow inside an inset rounded card.
 *
 * Timing is driven by the active progress bar's CSS animation: when it ends, the next
 * slide is requested. Pausing (hidden tab, hovering the indicators, keyboard focus in
 * the hero, the quick-track panel, or the pause button) pauses that animation, so the
 * bar and the timer can never drift apart. A slide only becomes current once its image
 * has loaded (see slideshow-state.ts). Reduced motion: slide 1 only, no zoom, no autoplay;
 * indicators still work.
 */
export function HeroSlideshow({
  slides,
  showPlaceholderLabel,
}: {
  slides: HeroSlide[];
  showPlaceholderLabel: boolean;
}) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const visible = usePageVisible();
  const [state, dispatch] = React.useReducer(slideshowReducer, slides.length, initialSlideshow);
  const [hoverIndicators, setHoverIndicators] = React.useState(false);
  const [focusWithin, setFocusWithin] = React.useState(false);
  const [trackOpen, setTrackOpen] = React.useState(false);
  const [userPaused, setUserPaused] = React.useState(false);
  const [announce, setAnnounce] = React.useState(false);
  const touchX = React.useRef<number | null>(null);

  const count = slides.length;
  const autoplay = !reduced && !userPaused && count > 1;
  const paused = !visible || hoverIndicators || focusWithin || trackOpen;
  const current = slides[state.current]!;

  const { previous: fadingOut, current: currentIndex } = state;
  React.useEffect(() => {
    if (fadingOut === null) return;
    const t = setTimeout(() => dispatch({ type: "settled" }), FADE_MS);
    return () => clearTimeout(t);
  }, [fadingOut, currentIndex]);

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
    if (e.key === "ArrowRight") {
      e.preventDefault();
      userStep(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      userStep(-1);
    }
  };

  const mounted = mountedSlides(state, autoplay);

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
      className="relative isolate mx-3 mt-3 h-[min(92svh,920px)] min-h-[620px] overflow-hidden rounded-[28px] bg-navy-900 text-white md:mx-4 md:mt-4"
    >
      {/* Photo layers */}
      <div className="absolute inset-0 -z-10">
        {mounted.map((i) => (
          <SlideLayer
            key={slides[i]!.id}
            slide={slides[i]!}
            index={i}
            role={i === state.current ? "current" : i === state.previous ? "previous" : "hidden"}
            zoom={!reduced}
            onReady={(ready) => dispatch({ type: ready ? "loaded" : "unloaded", index: i })}
          />
        ))}
        {/* Readability overlays: bottom-left navy fade plus a top band behind the nav. */}
        <div className="absolute inset-0 z-30 bg-[linear-gradient(to_top_right,rgba(6,18,46,0.85)_0%,rgba(6,18,46,0.55)_40%,rgba(6,18,46,0)_75%)]" />
        <div className="absolute inset-x-0 top-0 z-30 h-40 bg-gradient-to-b from-navy-950/60 to-transparent" />
      </div>

      {/* Visually hidden image description for the current slide. */}
      <p className="sr-only">Background photo: {current.alt}.</p>

      <div className="flex h-full flex-col justify-end gap-8 px-5 pt-28 pb-20 md:px-10 md:pb-24 lg:px-14">
        <div
          key={current.id}
          role="group"
          aria-roledescription="slide"
          aria-label={`${state.current + 1} of ${count}`}
          className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,400px)] lg:gap-16"
        >
          <div className="flex max-w-4xl flex-col items-start gap-5">
            <span className="inline-flex animate-fade-up items-center gap-2 rounded-full border border-white/35 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
              <span aria-hidden className="size-1.5 rounded-full bg-gold-400" />
              {current.eyebrow}
            </span>
            <h1 className="line-clamp-3 max-w-[18ch] animate-fade-up text-hero font-extrabold text-balance [animation-delay:60ms] lg:line-clamp-2 lg:max-w-[16ch]">
              <span className="sr-only">JMS Courier & Logistics. </span>
              {current.headline}
            </h1>
            <div className="flex w-full animate-fade-up flex-col gap-3 [animation-delay:120ms] sm:w-auto sm:flex-row lg:hidden">
              <Button asChild variant="white" size="lg" arrow>
                <Link href="/ship">Send a Package</Link>
              </Button>
              <Button asChild variant="glass" size="lg">
                <Link href="/track">Track Package</Link>
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-5 lg:pb-2">
            <p className="animate-fade-up text-base leading-relaxed text-white/85 [animation-delay:120ms] md:text-lg">
              {current.sub}
            </p>
            <div className="flex animate-fade-up flex-wrap gap-3 [animation-delay:180ms]">
              <Button asChild variant="glass" arrow>
                <Link href="/services">Our Services</Link>
              </Button>
              <Button asChild variant="gold" className="hidden lg:inline-flex">
                <Link href="/ship">Get a Quote</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showPlaceholderLabel && current.placeholder ? (
        <Badge variant="placeholder" className="absolute top-24 left-5 md:top-28 md:left-10 lg:left-14">
          [PLACEHOLDER: hero photo {state.current + 1}]
        </Badge>
      ) : null}

      {/* Indicators */}
      <div
        className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-3 px-5 md:bottom-8"
        onMouseEnter={() => setHoverIndicators(true)}
        onMouseLeave={() => setHoverIndicators(false)}
      >
        {count > 1 && !reduced ? (
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white"
            aria-label={userPaused ? "Play slideshow" : "Pause slideshow"}
          >
            {userPaused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
          </button>
        ) : null}
        <ol className="flex items-center gap-1.5" aria-label="Choose a slide">
          {slides.map((slide, i) => {
            const active = i === state.current;
            return (
              <li key={slide.id}>
                <button
                  type="button"
                  onClick={() => userGo(i)}
                  aria-label={`Slide ${i + 1}: ${slide.eyebrow}`}
                  aria-current={active ? "true" : undefined}
                  className="group grid h-9 place-items-center rounded-full px-0.5 outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span className="relative block h-[3px] w-5 overflow-hidden rounded-full bg-white/30 transition-[width] duration-300 group-hover:bg-white/50 sm:w-8 md:w-10">
                    {active ? (
                      autoplay ? (
                        <span
                          key={`${slide.id}-${state.current}`}
                          className="absolute inset-0 origin-left animate-hero-progress rounded-full bg-white motion-reduce:animate-none"
                          style={{
                            animationPlayState: paused ? "paused" : "running",
                            ["--hero-slide-ms" as string]: `${SLIDE_MS}ms`,
                          }}
                          onAnimationEnd={() => dispatch({ type: "step", delta: 1 })}
                        />
                      ) : (
                        <span className="absolute inset-0 rounded-full bg-white" />
                      )
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Right-edge quick-track tab */}
      <Popover open={trackOpen} onOpenChange={setTrackOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Quick track a parcel"
            className="absolute top-1/2 right-0 flex h-24 w-7 -translate-y-1/2 flex-col items-center justify-center gap-1.5 rounded-l-2xl border border-r-0 border-white/25 bg-white/15 backdrop-blur-md outline-none hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white md:w-8"
          >
            <span aria-hidden className="size-1.5 rounded-full bg-white" />
            <span aria-hidden className="size-1.5 rounded-full bg-white" />
            <span aria-hidden className="size-1.5 rounded-full bg-white" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="left"
          align="center"
          sideOffset={10}
          className="w-[min(340px,calc(100vw-56px))] rounded-3xl p-5"
        >
          <QuickTrack
            onTrack={(id) => {
              setTrackOpen(false);
              router.push(`/track/${id}`);
            }}
          />
        </PopoverContent>
      </Popover>

      <div aria-live={announce || !autoplay ? "polite" : "off"} aria-atomic className="sr-only">
        Slide {state.current + 1} of {count}: {current.eyebrow}. {current.headline}
      </div>
    </section>
  );
}

/**
 * One photo layer. Reports when its image is decoded and when it unmounts, so the
 * slideshow only ever fades to a layer that is in the DOM and painted.
 */
function SlideLayer({
  slide,
  index,
  role,
  zoom,
  onReady,
}: {
  slide: HeroSlide;
  index: number;
  role: "current" | "previous" | "hidden";
  zoom: boolean;
  onReady: (ready: boolean) => void;
}) {
  const imgRef = React.useRef<HTMLImageElement>(null);
  // Latest callback without re-running the mount effect (React 19.1 has no useEffectEvent).
  const report = React.useRef(onReady);
  React.useLayoutEffect(() => {
    report.current = onReady;
  });
  React.useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) report.current(true);
    return () => report.current(false);
  }, []);
  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0 transition-opacity ease-in-out",
        role === "current" && "z-20 opacity-100",
        role === "previous" && "z-10 opacity-100",
        role === "hidden" && "z-0 opacity-0",
      )}
      style={{ transitionDuration: `${FADE_MS}ms` }}
    >
      <Image
        ref={imgRef}
        src={slide.image}
        alt=""
        fill
        sizes="(min-width: 768px) calc(100vw - 32px), calc(100vw - 24px)"
        quality={72}
        priority={index === 0}
        loading={index === 0 ? undefined : "eager"}
        onLoad={() => onReady(true)}
        className={cn(
          "object-cover will-change-transform motion-reduce:animate-none",
          role !== "hidden" && zoom && "animate-hero-zoom",
        )}
      />
    </div>
  );
}

function QuickTrack({ onTrack }: { onTrack: (id: string) => void }) {
  const id = React.useId();
  const [error, setError] = React.useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("trackingId") ?? "");
        const tid = normaliseTrackingId(value);
        if (!tid) {
          setError("Tracking IDs look like JMS-NG-NG-000431.");
          return;
        }
        onTrack(tid);
      }}
    >
      <label htmlFor={id} className="font-display text-lg font-bold text-foreground">
        Track a parcel
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          name="trackingId"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="JMS-NG-NG-000431"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 font-mono text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" size="icon" className="size-12" aria-label="Track">
          <Search aria-hidden />
        </Button>
      </div>
      <p
        id={`${id}-hint`}
        aria-live="polite"
        className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")}
      >
        {error ?? "Enter the tracking ID from your receipt or SMS."}
      </p>
      <Link href="/track" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
        More tracking options <ArrowUpRight aria-hidden className="size-4" />
      </Link>
    </form>
  );
}
