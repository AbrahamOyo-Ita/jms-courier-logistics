"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { WORLD, type LiveMapModel } from "@/lib/network/live-map-view";
import type { GlobeEngine } from "./globe-engine";
import { useReducedMotion } from "./use-media";

/**
 * The JMS network on a dotted globe you can turn. A plane flies from place to place; where
 * it lands, that state or country lights up. Tabs move between Nigeria, the other countries
 * with several cities, and the world. Press a place on the globe to send the plane there.
 * The drawing itself is in globe-engine.ts; the same places are listed for screen readers.
 */
export function NetworkGlobe({ model, className }: { model: LiveMapModel; className?: string }) {
  const reduced = useReducedMotion();
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const engine = React.useRef<GlobeEngine | null>(null);
  const [viewId, setViewId] = React.useState(model.views[0]?.id ?? WORLD);
  const view = model.views.find((v) => v.id === viewId) ?? model.views[0]!;

  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let stopped = false;
    // The drawing code and the outlines load when the globe is about to be needed.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        void import("./globe-engine").then(({ createGlobe }) => {
          if (stopped) return;
          engine.current = createGlobe(el, model, { reduced, first: el.dataset.view! });
          el.dataset.ready = "";
        });
      },
      { rootMargin: "300px 0px" },
    );
    near.observe(el);
    return () => {
      stopped = true;
      near.disconnect();
      engine.current?.destroy();
      engine.current = null;
      delete el.dataset.ready;
    };
  }, [model, reduced]);

  const show = (id: string) => {
    setViewId(id);
    engine.current?.show(id);
  };

  return (
    <div className={cn("flex min-h-0 flex-col items-center gap-3 lg:gap-4", className)}>
      <div
        role="group"
        aria-label="Choose a map"
        className="relative z-10 flex gap-1 rounded-full border border-white/20 bg-white/5 p-1"
      >
        {model.views.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={v.id === view.id}
            onClick={() => show(v.id)}
            className="h-10 rounded-full px-4 text-[15px] font-semibold text-white/80 transition-colors outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-gold-400 aria-pressed:bg-white aria-pressed:text-navy-950 sm:px-5"
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="globe-box relative aspect-square max-w-full">
        {/* The air and the lit body never change, so they are plain CSS under the canvas. */}
        <div
          aria-hidden
          className="absolute inset-[3%] rounded-full bg-[radial-gradient(circle_at_30%_24%,var(--blue-700)_0%,var(--navy-900)_56%,#081638_92%)] shadow-[0_0_80px_6px_rgb(46_99_230/0.45),inset_0_0_0_1px_rgb(255_255_255/0.08)]"
        />
        <canvas
          ref={canvas}
          data-view={view.id}
          aria-hidden
          className="absolute -inset-[8%] size-[116%] max-w-none cursor-grab touch-pan-y font-display opacity-0 transition-opacity duration-700 select-none active:cursor-grabbing data-ready:opacity-100"
        />
      </div>

      <ul aria-label={`Places on the ${view.label} map`} className="sr-only">
        {view.places.map((p) => (
          <li key={p.id}>
            {p.name}
            {p.open ? null : ", coming soon"}
          </li>
        ))}
      </ul>
    </div>
  );
}
