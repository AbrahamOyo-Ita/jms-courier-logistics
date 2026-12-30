"use client";

import * as React from "react";
import Image from "next/image";
import { Plane } from "lucide-react";

import { cn } from "@/lib/utils";
import { HORIZON_PATH } from "@/components/marketing/horizon/arc";
import { useReducedMotion } from "@/components/marketing/horizon/use-media";

export type JourneyStop = {
  id: string;
  label: string;
  description: string;
  time: string;
  place: string;
  image: string;
};

/** Share of each stop's scroll distance that the photo rests before the next one rises. */
const REST = 0.4;

/**
 * One parcel, from booked to delivered. The stage stays put while the page scrolls past
 * it (native scrolling, `position: sticky`), and the scroll position drives everything:
 * each stop's photo rises over the last, the scan is added to the list, and the plane on
 * the card flies from one city to the other. With reduced motion the stage does not pin:
 * the full list and one photo.
 */
export function Journey({
  stops,
  header,
  route,
}: {
  stops: JourneyStop[];
  header: React.ReactNode;
  route: { from: string; to: string; id: string; service: string };
}) {
  const reduced = useReducedMotion();
  const host = React.useRef<HTMLDivElement>(null);
  const photos = React.useRef<HTMLDivElement>(null);
  const [reached, setReached] = React.useState(0);

  React.useEffect(() => {
    const el = host.current;
    const layers = [...(photos.current?.children ?? [])] as HTMLElement[];
    if (reduced || !el || !layers.length) return;
    const loaded = (i: number) => (layers[i]?.querySelector("img")?.naturalWidth ?? 0) > 0;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const travel = box.height - window.innerHeight;
      const progress = Math.min(1, Math.max(0, -box.top / travel));
      const at = progress * (stops.length - 1);
      const stop = Math.min(stops.length - 2, Math.floor(at));
      const t = Math.max(0, (at - stop - REST) / (1 - REST));
      setReached(Math.round(t > 0.5 ? stop + 1 : stop));
      el.style.setProperty("--at", progress.toFixed(4));

      // On a slow connection, the last photo that has arrived stands in for one that has not.
      let base = stop;
      while (base > 0 && !loaded(base)) base--;
      const rising = t > 0 && loaded(stop + 1) ? stop + 1 : -1;
      layers.forEach((layer, i) => {
        layer.style.visibility = i === base || i === rising ? "visible" : "hidden";
        layer.classList.toggle("photo-wipe", i === rising);
        if (i === rising) layer.style.setProperty("--rise", `${(12 + 138 * t * t).toFixed(2)}%`);
      });
    };
    const request = () => {
      frame ||= requestAnimationFrame(paint);
    };
    request();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    // Photos arrive while the stage is on screen.
    const loads = photos.current;
    loads?.addEventListener("load", request, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      loads?.removeEventListener("load", request, true);
      el.style.removeProperty("--at");
      layers.forEach((layer) => {
        layer.removeAttribute("style");
        layer.classList.remove("photo-wipe");
      });
    };
  }, [reduced, stops.length]);

  const now = reduced ? stops.length - 1 : reached;
  return (
    <div
      ref={host}
      data-journey=""
      className="relative bg-navy-950 motion-safe:h-[var(--travel)]"
      style={{ ["--travel" as string]: `calc(100svh + ${(stops.length - 1) * 58}svh)` }}
    >
      <div className="relative isolate flex min-h-svh flex-col overflow-hidden text-white motion-safe:sticky motion-safe:top-0 motion-safe:h-svh lg:block">
        <div className="relative -z-10 min-h-[260px] flex-1 lg:absolute lg:inset-0">
          <div ref={photos} aria-hidden>
            {stops.map((s, i) => (
              <div key={s.id} className={cn("absolute inset-0", i !== (reduced ? stops.length - 1 : 0) && "invisible")}>
                <div className="absolute inset-0">
                  <Image src={s.image} alt="" fill sizes="100vw" quality={72} className="object-cover" />
                </div>
              </div>
            ))}
          </div>
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,18,46,0.9)_0%,rgba(6,18,46,0.35)_45%,rgba(6,18,46,0)_70%)]"
          />
          <div className="absolute inset-x-5 bottom-5 md:inset-x-10 lg:inset-x-auto lg:right-14 lg:bottom-28 lg:left-[clamp(480px,42vw,660px)]">
            {header}
          </div>
        </div>

        {/* The parcel. Every scan stays listed; those still to come are quiet. */}
        <div className="bg-white p-5 text-slate-900 md:p-8 lg:absolute lg:top-24 lg:bottom-10 lg:left-14 lg:flex lg:w-[clamp(360px,32vw,460px)] lg:flex-col lg:rounded-[28px] lg:p-8">
          <RouteArc {...route} />
          <ol
            className="relative mt-4 flex flex-col before:absolute before:inset-y-3 before:left-[4.5px] before:w-px before:bg-slate-900/15 lg:mt-5 lg:flex-1 lg:justify-between"
            aria-label="Tracking milestones, in order"
          >
            {stops.map((s, i) => {
              const done = i <= now;
              const live = i === now;
              return (
                <li
                  key={s.id}
                  className={cn(
                    "relative flex items-baseline justify-between gap-4 py-[3px] pl-6 before:absolute before:top-[0.8em] before:left-0 before:size-2.5 before:rounded-full before:ring-4 before:ring-white before:transition-colors before:duration-300 lg:py-1 lg:before:top-[0.85em]",
                    done ? "before:bg-blue-700" : "before:bg-slate-400",
                    live && "before:bg-gold-500",
                  )}
                >
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block font-display tracking-[-0.01em] transition-[color,font-size] duration-300",
                        live
                          ? "text-lg font-extrabold text-blue-700 lg:text-2xl"
                          : "text-[15px] font-semibold lg:text-base",
                        !done && "text-slate-600",
                      )}
                    >
                      {s.label}
                    </span>
                    <span
                      className={cn(
                        "grid text-sm leading-snug text-slate-600 transition-[grid-template-rows] duration-300",
                        live && !reduced ? "grid-rows-[1fr]" : "grid-rows-[0fr] motion-reduce:grid-rows-[1fr]",
                      )}
                    >
                      <span className="overflow-hidden">{s.description}</span>
                    </span>
                  </span>
                  <span
                    aria-hidden={!done || undefined}
                    className={cn(
                      "shrink-0 text-right font-mono text-xs text-slate-600 tabular-nums transition-opacity duration-300",
                      !done && "opacity-0",
                    )}
                  >
                    {s.time}
                    <span className="hidden font-sans lg:block">{s.place}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** The parcel's route: two cities, and the plane between them at the point you have scrolled to. */
function RouteArc({ from, to, id, service }: { from: string; to: string; id: string; service: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4 text-sm text-slate-600">
        <p>
          <span className="sr-only">Tracking a parcel, </span>
          <span className="font-mono text-slate-900">{id}</span>
        </p>
        <p className="font-semibold text-blue-700">{service}</p>
      </div>
      <div aria-hidden className="route-arc relative mx-4 mt-5 h-7 lg:mt-7 lg:h-14">
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <path
            d={HORIZON_PATH}
            fill="none"
            stroke="rgb(17 24 39 / 0.25)"
            strokeWidth={2}
            strokeDasharray="1 7"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <svg
          viewBox="0 0 100 10"
          preserveAspectRatio="none"
          className="route-arc-flown absolute inset-0 size-full overflow-visible"
        >
          <path
            d={HORIZON_PATH}
            fill="none"
            stroke="var(--blue-700)"
            strokeWidth={3}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span className="route-arc-plane grid size-9 place-items-center rounded-full bg-gold-500 text-navy-950 lg:size-11">
          <Plane className="size-4 rotate-45 lg:size-5" />
        </span>
      </div>
      <p className="mt-2 flex justify-between gap-4 font-display text-xl font-extrabold tracking-[-0.03em] lg:text-2xl">
        <span>{from}</span>
        <span className="sr-only">to</span>
        <span>{to}</span>
      </p>
    </div>
  );
}
