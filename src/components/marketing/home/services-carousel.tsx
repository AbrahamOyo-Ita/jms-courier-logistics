"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";

import { SERVICE_CARDS } from "@/content/home";
import { Badge } from "@/components/ui/badge";

/**
 * §7 Essential services. Native horizontal scroll with snap points (touch and trackpad
 * work for free); the round buttons scroll by one card and disable at either end.
 */
export function ServicesCarousel({ showPlaceholderLabel }: { showPlaceholderLabel: boolean }) {
  const track = React.useRef<HTMLUListElement>(null);
  const [edge, setEdge] = React.useState({ start: true, end: false });

  const update = React.useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  React.useEffect(() => {
    update();
    const el = track.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.querySelector("li");
    if (!el || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (card.getBoundingClientRect().width + 16), behavior: reduce ? "auto" : "smooth" });
  };

  const btn =
    "grid size-12 place-items-center rounded-full border border-white/25 text-white transition-colors outline-none hover:bg-white hover:text-navy-950 focus-visible:ring-2 focus-visible:ring-gold-400 disabled:pointer-events-none disabled:opacity-35";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex justify-end gap-3">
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
        className="-mx-5 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-4 overflow-x-auto px-5 pb-2 md:-mx-10 md:scroll-px-10 md:px-10 [&::-webkit-scrollbar]:hidden"
      >
        {SERVICE_CARDS.map((s) => {
          const Icon = s.icon;
          return (
            <li key={s.title} className="w-[82%] shrink-0 snap-start sm:w-[46%] lg:w-[31%] xl:w-[23.5%]">
              <Link
                href={s.href}
                className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white/[0.06] ring-1 ring-white/10 transition-colors outline-none hover:bg-white/[0.1] focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                <div className="flex flex-1 flex-col gap-4 p-6">
                  <div className="flex items-center justify-between">
                    <span className="grid size-12 place-items-center rounded-2xl bg-gold-500 text-navy-950">
                      <Icon aria-hidden className="size-6" />
                    </span>
                    <span className="grid size-10 place-items-center rounded-full border border-white/20 text-white transition-colors group-hover:bg-white group-hover:text-navy-950">
                      <ArrowUpRight aria-hidden className="size-4" />
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">{s.title}</h3>
                  <p className="line-clamp-2 text-sm leading-relaxed text-white/75">{s.body}</p>
                </div>
                <div className="relative mx-3 mb-3 aspect-[16/10] overflow-hidden rounded-2xl">
                  <Image
                    src={s.image}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 80vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  {showPlaceholderLabel ? (
                    <Badge variant="placeholder" className="absolute top-3 left-3">
                      [PLACEHOLDER photo]
                    </Badge>
                  ) : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
