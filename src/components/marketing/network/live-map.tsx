"use client";

import * as React from "react";
import Link from "next/link";
import { Plane, Ship, Truck } from "lucide-react";

import { MAP_VIEWBOX, projectLngLat, unprojectXY } from "@/content/geo/map-projection";
import { cn } from "@/lib/utils";
import { alongCurve, bow, type Point } from "@/lib/marketing/curve";
import { nextStop, type LiveMapModel, type MapLink, type MapMode, type MapPlace } from "@/lib/network/live-map-view";
import { useReducedMotion } from "@/components/marketing/horizon/use-media";

const { width: W, height: H } = MAP_VIEWBOX;
const ICON: Record<MapMode, typeof Plane> = { road: Truck, air: Plane, sea: Ship };
const PACE = { calm: 1.35, normal: 1, lively: 0.72 } as const;

export type MapOffice = { id: string; name: string; href: string; lat: number; lng: number };
type Hop = { link: MapLink; from: string; to: string };
type Spot = MapPlace & { x: number; y: number; away: boolean; side: Side | null };
type Side = "right" | "left" | "top" | "bottom" | "corner";

/**
 * The live map. Vehicles travel along the connections and the state they reach lights up.
 * Hover or tap a state for its name, a city for its connections. `focus` and `selected`
 * come from the list beside the map, so the two always show the same thing.
 *
 * The outlines (`children`, see map-base.tsx) are rendered on the server.
 */
export function LiveMap({
  model,
  offices = [],
  selected = null,
  focus = null,
  onSelect,
  onPoint,
  still = false,
  className,
  children,
}: {
  model: LiveMapModel;
  offices?: MapOffice[];
  /** City whose connections stand out. */
  selected?: string | null;
  /** A connection to show now: `[from, to]`. */
  focus?: readonly [string, string] | null;
  onSelect?: (id: string | null) => void;
  /** Admin: a click on empty map, as coordinates. */
  onPoint?: (lng: number, lat: number) => void;
  /** Admin: no travelling. */
  still?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const box = React.useRef<HTMLDivElement>(null);
  const vehicle = React.useRef<HTMLDivElement>(null);
  const trailLine = React.useRef<SVGPathElement>(null);
  const [visible, setVisible] = React.useState(false);
  const spots = React.useMemo(() => arrange(model.cities.places), [model]);
  const byId = React.useMemo(() => new Map(spots.map((s) => [s.id, s])), [spots]);
  const links = model.cities.links;
  const [at, setAt] = React.useState<string | null>(null);
  const [hop, setHop] = React.useState<Hop | null>(null);
  const visited = React.useRef<string[]>([]);
  const [tip, setTip] = React.useState<{ x: number; y: number; name: string; note: string } | null>(null);

  React.useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.3 });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);

  const start = React.useCallback(
    (from: string, to: string) => {
      const link = links.find((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from));
      if (link) setHop({ link, from, to });
    },
    [links],
  );

  // A connection picked in the list goes first; a picked city shows its own connections.
  React.useEffect(() => {
    if (focus && !still) start(focus[0], focus[1]);
  }, [focus, start, still]);
  React.useEffect(() => {
    if (selected) {
      setHop(null);
      setAt(selected);
    }
  }, [selected]);

  const touring = visible && !reduced && !still && model.autoplay && !focus && !hop;
  React.useEffect(() => {
    if (!touring) return;
    const timer = setTimeout(
      () => {
        const here = selected ?? at ?? links[0]?.from;
        const next = here && nextStop({ links }, here, visited.current);
        if (next) start(here, next);
      },
      (at ? 1100 : 300) * PACE[model.speed],
    );
    return () => clearTimeout(timer);
  }, [touring, at, selected, links, start, model.speed]);

  // The vehicle and the line behind it. Only `translate` moves it, so it stays off the main thread.
  React.useEffect(() => {
    if (!hop) return;
    const arrive = () => {
      visited.current = [...visited.current.slice(-60), hop.to];
      setAt(hop.to);
      setHop(null);
    };
    const [a, m, b] = curveOf(byId.get(hop.from)!, byId.get(hop.to)!);
    const el = vehicle.current;
    if (reduced || !el) return arrive();
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const timing = {
      duration: (900 + length * 2.4) * PACE[model.speed],
      easing: "cubic-bezier(0.5, 0, 0.25, 1)",
      fill: "both" as const,
    };
    const steps = Array.from({ length: 21 }, (_, i) => {
      const p = alongCurve(a, m, b, i / 20);
      return { translate: `${(p.x / W) * 100}cqw ${(p.y / H) * 100}cqh`, scale: i === 0 || i === 20 ? 0.6 : 1 };
    });
    const ride = el.animate(steps, timing);
    const line = trailLine.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing);
    ride.onfinish = arrive;
    return () => {
      ride.cancel();
      line?.cancel();
    };
  }, [hop, byId, reduced, model.speed]);

  // Light up the state (or country) under the current place.
  const lit = hop ? byId.get(hop.from)?.shape : at ? byId.get(at)?.shape : null;
  React.useEffect(() => {
    const shape = lit && box.current?.querySelector(`[data-iso="${lit}"]`);
    if (!shape) return;
    shape.setAttribute("data-lit", "");
    return () => shape.removeAttribute("data-lit");
  }, [lit]);

  const centre = selected ?? (hop ? null : at);
  const Vehicle = ICON[hop?.link.mode ?? "road"];

  return (
    <div
      ref={box}
      className={cn(
        "[container-type:size] relative aspect-[1000/571] w-full",
        onPoint && "cursor-crosshair",
        className,
      )}
      onPointerOver={(e) => {
        const shape = (e.target as Element).closest<SVGPathElement>("[data-iso]");
        if (!shape) return setTip(null);
        const area = shape.getBBox();
        setTip({
          x: area.x + area.width / 2,
          y: area.y + area.height * 0.4,
          name: shape.dataset.name!,
          note: shape.dataset.open === undefined ? "Not yet: ask us about it" : "We deliver here",
        });
      }}
      onPointerLeave={() => setTip(null)}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (onPoint) {
          const [lng, lat] = unprojectXY(
            ((e.clientX - rect.left) / rect.width) * W,
            ((e.clientY - rect.top) / rect.height) * H,
          );
          onPoint(lng, lat);
          return;
        }
        // A tap on a state picks its city.
        const iso = (e.target as Element).closest<SVGPathElement>("[data-iso]")?.dataset.iso;
        const spot = iso && spots.find((s) => s.shape === iso);
        if (spot) onSelect?.(spot.id === selected ? null : spot.id);
      }}
    >
      {children}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        {links.map((l) => {
          const [from, to] = [byId.get(l.from), byId.get(l.to)];
          if (!from || !to) return null;
          const live = centre !== null && (l.from === centre || l.to === centre);
          return (
            <path
              key={l.id}
              d={pathOf(curveOf(from, to))}
              fill="none"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
              strokeWidth={live ? 2 : 1.5}
              strokeDasharray={l.open ? undefined : "2 7"}
              className={cn(
                "transition-opacity duration-300",
                l.open ? "stroke-gold-400" : "stroke-white",
                live ? "opacity-100" : l.open ? "opacity-20" : "opacity-60",
              )}
            />
          );
        })}
        {hop ? (
          <path
            ref={trailLine}
            d={pathOf(curveOf(byId.get(hop.from)!, byId.get(hop.to)!))}
            fill="none"
            pathLength={1}
            strokeDasharray="1 1"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeWidth={3.5}
            className="stroke-gold-400"
          />
        ) : null}
      </svg>

      {spots.map((s) => {
        const strong = s.id === centre || s.id === hop?.from || s.id === hop?.to;
        return (
          <span
            key={s.id}
            aria-hidden
            className={cn("absolute", strong ? "z-20" : "z-10")}
            style={{ left: `${(s.x / W) * 100}%`, top: `${(s.y / H) * 100}%` }}
          >
            {s.id.length === 2 ? null : (
              <span
                className={cn(
                  "absolute size-2.5 -translate-1/2 rounded-full border-2 border-navy-950 transition-[scale] duration-300 md:size-3.5",
                  s.open ? "bg-white" : "bg-[#c3cfea]",
                  strong && "scale-150",
                )}
              />
            )}
            {onSelect && s.open ? (
              // For pointers. The same choice is in the list of cities beside the map.
              <button
                type="button"
                tabIndex={-1}
                className="absolute size-7 -translate-1/2 cursor-pointer rounded-full"
                onPointerEnter={() => setTip(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(s.id === selected ? null : s.id);
                }}
              />
            ) : null}
            {s.id.length === 2 ? null : (
              <span
                className={cn(
                  "pointer-events-none absolute text-[11px] leading-none font-semibold whitespace-nowrap text-white [text-shadow:0_0_4px_var(--navy-950),0_0_4px_var(--navy-950),0_1px_2px_var(--navy-950)] md:text-[13px]",
                  SIDE[s.side ?? (s.x > W / 2 ? "left" : "right")],
                  strong ? "font-extrabold" : !s.side ? "hidden" : !s.away && "max-md:hidden",
                )}
              >
                {s.name}
                {s.open ? null : <span className="max-md:hidden">, soon</span>}
              </span>
            )}
          </span>
        );
      })}

      {offices.map((o) => {
        const [x, y] = projectLngLat(o.lng, o.lat);
        return (
          <Link
            key={o.id}
            href={o.href}
            aria-label={`${o.name}: address and hours`}
            className="group/pin absolute z-30 grid size-9 [transform-origin:50%_100%] -translate-x-1/2 -translate-y-full [rotate:45deg] place-items-center rounded-full rounded-br-none bg-gold-500 text-navy-950 outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
          >
            <span className="size-3 rounded-full bg-navy-950" />
          </Link>
        );
      })}

      {hop ? (
        <div ref={vehicle} aria-hidden className="pointer-events-none absolute top-0 left-0 z-30 size-0">
          <span className="absolute grid size-8 -translate-1/2 place-items-center rounded-full bg-gold-500 text-navy-950 shadow-[0_0_0_5px_rgb(242_169_0/0.28)] md:size-11">
            <Vehicle className="size-4 md:size-5" />
          </span>
        </div>
      ) : null}

      {tip && !onPoint ? (
        <span
          aria-hidden
          className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-full rounded-xl bg-white px-3 py-2 text-sm leading-tight whitespace-nowrap text-slate-900 shadow-lift"
          style={{ left: `${Math.min(88, Math.max(12, (tip.x / W) * 100))}%`, top: `${(tip.y / H) * 100}%` }}
        >
          <span className="block font-semibold">{tip.name}</span>
          <span className="block text-slate-600">{tip.note}</span>
        </span>
      ) : null}
    </div>
  );
}

const SIDE = {
  right: "left-2.5 -translate-y-1/2 md:left-3",
  left: "right-2.5 -translate-y-1/2 md:right-3",
  top: "bottom-2.5 -translate-x-1/2",
  bottom: "top-2.5 -translate-x-1/2",
  corner: "top-2 -right-1.5",
} as const;

/** Drawn west to east, so a connection looks the same whichever way it is travelled. */
function curveOf(from: Spot, to: Spot): [Point, Point, Point] {
  const [a, b]: [Point, Point] = [
    [from.x, from.y],
    [to.x, to.y],
  ];
  return [a, bow(...(from.x < to.x ? ([a, b] as const) : ([b, a] as const)), 0.2), b];
}
const pathOf = ([a, m, b]: [Point, Point, Point]) =>
  `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;

/**
 * Positions on the map, and a free side for each name. A place outside the frame (London,
 * Dubai) is drawn at the edge, in its true direction.
 */
function arrange(places: MapPlace[]): Spot[] {
  const pad = { x: 26, y: 30 };
  const [ox, oy] = projectLngLat(8.1, 9.4);
  const raw = places.map((p) => {
    const [x, y] = projectLngLat(p.lng, p.lat);
    const away = x < 0 || x > W || y < 0 || y > H;
    if (!away) return { ...p, x, y, away };
    const [dx, dy] = [x - ox, y - oy];
    const reach = Math.min(
      dx > 0 ? (W - pad.x - ox) / dx : dx < 0 ? (pad.x - ox) / dx : Infinity,
      dy > 0 ? (H - pad.y - oy) / dy : dy < 0 ? (pad.y - oy) / dy : Infinity,
    );
    return { ...p, x: ox + dx * reach, y: oy + dy * reach, away };
  });
  const taken = raw.map((p) => [p.x - 9, p.y - 9, 18, 18] as const);
  const boxes: (readonly [number, number, number, number])[] = [...taken];
  return raw.map((p): Spot => {
    // Phones show the names outside the frame, where a letter takes up more of the map.
    const w = p.away ? Math.max((p.name.length + 6) * 9, p.name.length * 16) : (p.name.length + (p.open ? 0 : 6)) * 9;
    const h = p.away ? 28 : 16;
    const options = {
      right: [p.x + 12, p.y - h / 2, w, h],
      left: [p.x - 12 - w, p.y - h / 2, w, h],
      top: [p.x - w / 2, p.y - 12 - h, w, h],
      bottom: [p.x - w / 2, p.y + 12, w, h],
      corner: [p.x + 8 - w, p.y + 12, w, h],
    } as const;
    const free = (b: readonly [number, number, number, number]) =>
      b[0] > 0 &&
      b[0] + b[2] < W &&
      b[1] > 0 &&
      b[1] + b[3] < H &&
      !boxes.some((t) => b[0] < t[0] + t[2] && t[0] < b[0] + b[2] && b[1] < t[1] + t[3] && t[1] < b[1] + b[3]);
    const side =
      (Object.keys(options) as Side[]).find((k) => free(options[k])) ??
      // Places outside the frame always keep their name; the rest show it when they are picked.
      (p.away ? (p.x > W / 2 ? "left" : "right") : null);
    if (side) boxes.push(options[side]);
    return { ...p, side };
  });
}
