"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { SERVICE_CARDS } from "@/content/home";
import { useWords } from "@/components/marketing/words";
import { PhotoStage } from "@/components/marketing/horizon/photo-stage";
import { useReducedMotion } from "@/components/marketing/horizon/use-media";
import { initialSlideshow, mountedSlides, slideshowReducer } from "./hero/slideshow-state";

const PHOTOS = SERVICE_CARDS.map((s) => ({ id: s.title, src: s.image }));

/**
 * §7 Services. Large screens: every service in one list, each with its photo, beside a large
 * picture that moves through them by itself, so nobody has to find the pictures by hovering.
 * The gold line under a name is the clock: it fills, and the next service comes up. Pointing
 * at a name, or reaching it with the keyboard, shows that one and holds it there. Smaller
 * screens: a swipeable row of cards with round previous and next buttons.
 */
export function ServicesIndex({ heading }: { heading: React.ReactNode }) {
  const reduced = useReducedMotion();
  const t = useWords();
  const [state, dispatch] = React.useReducer(slideshowReducer, SERVICE_CARDS.length, initialSlideshow);
  const [picked, setPicked] = React.useState(0);
  const [held, setHeld] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.35 });
    seen.observe(host.current!);
    return () => seen.disconnect();
  }, []);
  const pick = (i: number) => {
    setPicked(i);
    dispatch({ type: "go", index: i });
  };
  const current = SERVICE_CARDS[picked]!;
  return (
    <div
      ref={host}
      className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:min-h-[min(calc(100svh-190px),780px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16"
    >
      <div className="flex min-w-0 flex-col gap-8">
        {heading}
        <div className="relative hidden min-h-0 flex-1 overflow-hidden rounded-[28px] lg:block">
          <div aria-hidden className="absolute inset-0">
            <PhotoStage
              photos={PHOTOS}
              mounted={mountedSlides(state, visible)}
              current={state.current}
              previous={state.previous}
              sizes="(min-width: 1024px) 46vw, 1px"
              onReady={(index, ready) => dispatch({ type: ready ? "loaded" : "unloaded", index })}
              onSettled={() => dispatch({ type: "settled" })}
            />
          </div>
          <div
            aria-hidden
            className="absolute inset-0 z-10 bg-[linear-gradient(0deg,rgba(6,18,46,0.92)_0%,rgba(6,18,46,0.45)_32%,rgba(6,18,46,0)_60%)]"
          />
          <p
            key={picked}
            className="price-in absolute inset-x-8 bottom-7 z-10 max-w-[34ch] text-xl leading-snug font-medium [--i:0]"
          >
            {t(current.body)}
          </p>
        </div>
      </div>
      <CardRow
        onMouseLeave={() => setHeld(false)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
        }}
      >
        {SERVICE_CARDS.map((s, i) => {
          const active = i === picked;
          return (
            <li
              key={s.title}
              onMouseEnter={() => {
                setHeld(true);
                pick(i);
              }}
              onFocus={() => {
                setHeld(true);
                pick(i);
              }}
              className="group relative w-[78%] shrink-0 snap-start sm:w-[44%] lg:flex lg:w-auto lg:flex-1 lg:items-center lg:gap-5 lg:border-b lg:border-white/15 lg:py-1.5"
            >
              <div className="relative mb-5 aspect-[4/3] shrink-0 overflow-hidden rounded-[28px] lg:mb-0 lg:aspect-[4/3] lg:h-[clamp(32px,4.8svh,46px)] lg:rounded-[10px]">
                <Image
                  src={s.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 64px, (min-width: 640px) 44vw, 78vw"
                  className="object-cover"
                />
              </div>
              <div className="lg:flex-1">
                <h3
                  className={cn(
                    "font-display text-2xl leading-[1.05] font-bold tracking-[-0.03em] transition-[color,translate] duration-500 ease-out-soft lg:text-[clamp(1.2rem,min(2vw,3.1svh),1.9rem)]",
                    active ? "lg:translate-x-1.5 lg:text-white" : "lg:text-white/75",
                  )}
                >
                  <Link
                    href={s.href}
                    className="flex items-center justify-between gap-4 rounded outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-gold-400"
                  >
                    {t(s.title)}
                    <ArrowUpRight
                      aria-hidden
                      className={cn(
                        "size-7 shrink-0 text-gold-400 transition-[opacity,translate] duration-300 lg:size-6",
                        !active && "lg:-translate-x-1 lg:opacity-45",
                      )}
                    />
                  </Link>
                </h3>
                <p className="pt-2 text-base leading-relaxed text-white/80 lg:sr-only">{t(s.body)}</p>
              </div>
              {active ? (
                <span
                  key={`${picked}-${visible}`}
                  aria-hidden
                  data-running={(visible && !reduced && !held) || undefined}
                  onAnimationEnd={() => pick((picked + 1) % SERVICE_CARDS.length)}
                  className="service-clock absolute inset-x-0 -bottom-px hidden h-0.5 origin-left bg-gold-400 lg:block"
                />
              ) : null}
            </li>
          );
        })}
      </CardRow>
    </div>
  );
}

/** Native horizontal scroll with snap points below 1024px; a plain list above. */
function CardRow({
  children,
  ...events
}: { children: React.ReactNode } & Pick<React.ComponentProps<"ul">, "onMouseLeave" | "onBlur">) {
  const track = React.useRef<HTMLUListElement>(null);
  const [edge, setEdge] = React.useState({ start: true, end: false });

  React.useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.querySelector("li");
    if (!el || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (card.getBoundingClientRect().width + 20), behavior: reduce ? "auto" : "smooth" });
  };
  const btn =
    "grid size-12 place-items-center rounded-full border border-white/30 text-white transition-colors outline-none hover:bg-white hover:text-navy-950 focus-visible:ring-2 focus-visible:ring-gold-400 disabled:pointer-events-none disabled:opacity-35";

  return (
    <div className="flex min-w-0 flex-col-reverse gap-8 lg:flex-col">
      <div className="flex gap-3 lg:hidden">
        <button
          type="button"
          className={btn}
          onClick={() => scroll(-1)}
          disabled={edge.start}
          aria-label="Previous services"
          aria-controls="services-track"
        >
          <ArrowLeft aria-hidden className="size-5" />
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => scroll(1)}
          disabled={edge.end}
          aria-label="Next services"
          aria-controls="services-track"
        >
          <ArrowRight aria-hidden className="size-5" />
        </button>
      </div>
      <ul
        id="services-track"
        ref={track}
        {...events}
        className="-mx-5 no-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 md:-mx-10 md:scroll-px-10 md:px-10 lg:mx-0 lg:flex-1 lg:flex-col lg:gap-0 lg:overflow-visible lg:px-0"
      >
        {children}
      </ul>
    </div>
  );
}
