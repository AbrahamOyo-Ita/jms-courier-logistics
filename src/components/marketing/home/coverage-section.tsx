import { Suspense } from "react";
import Link from "next/link";

import {
  CONTEXT_COUNTRIES,
  MAP_ATTRIBUTION,
  MAP_VIEWBOX,
  NIGERIA_STATES,
  projectLngLat,
} from "@/content/geo/west-africa";
import type { City, Corridor, Office } from "@/lib/network/types";
import { TIER_META } from "@/lib/network/types";
import { activeRegionIsos, routePairs, type NetworkSnapshot } from "@/lib/network/serviceability";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Section } from "@/components/marketing/section";
import { PlayWhenVisible } from "@/components/marketing/play-when-visible";
import { RouteList, type RouteListItem } from "./route-list";

/** Label placement for cities that sit close together in the south-east. */
const LABEL: Record<string, { dx: number; dy: number; anchor: "start" | "end" | "middle" }> = {
  "port-harcourt": { dx: -9, dy: 4, anchor: "end" },
  uyo: { dx: 0, dy: 20, anchor: "middle" },
  calabar: { dx: 16, dy: 4, anchor: "start" },
};

/** Off-map endpoints for "coming soon" corridors, by compass direction. */
const EDGE: Record<NonNullable<Corridor["bearing"]>, { x: number; y: number; anchor: "start" | "middle" | "end" }> = {
  north: { x: 470, y: 26, anchor: "middle" },
  east: { x: 975, y: 300, anchor: "end" },
  south: { x: 760, y: 552, anchor: "end" },
};

/**
 * §10 Coverage and network. Everything drawn comes from the network data (routes,
 * offices, corridors), so the map can only show what JMS actually serves.
 */
export function CoverageSection({
  net,
  offices,
  corridors,
  showPlaceholderLabel,
}: {
  net: NetworkSnapshot;
  offices: Office[];
  corridors: Corridor[];
  showPlaceholderLabel: boolean;
}) {
  const active = activeRegionIsos(net);
  const pairs = routePairs(net);
  const servedCities = new Map<string, City>();
  for (const p of pairs) {
    servedCities.set(p.origin.id, p.origin);
    servedCities.set(p.destination.id, p.destination);
  }
  const byId = new Map(net.cities.map((c) => [c.id, c]));
  const headOffice = offices.find((o) => o.kind === "head_office");
  const hq = headOffice ? projectLngLat(headOffice.lng, headOffice.lat) : null;
  const ghActive = [...servedCities.values()].some((c) => c.countryCode === "GH");

  // International corridors drawn as arcs between served cities in different countries.
  const arcs = pairs
    .filter((p) => p.origin.countryCode !== p.destination.countryCode && p.origin.id < p.destination.id)
    .map((p) => {
      const [x1, y1] = projectLngLat(p.origin.lng, p.origin.lat);
      const [x2, y2] = projectLngLat(p.destination.lng, p.destination.lat);
      const mx = (x1 + x2) / 2;
      const my = Math.min(y1, y2) - Math.abs(x2 - x1) * 0.35;
      return { key: `${p.origin.id}-${p.destination.id}`, d: `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}` };
    });

  const comingSoon = corridors.filter((c) => c.status === "coming_soon" && c.bearing);

  const items: RouteListItem[] = pairs
    .map((p) => ({
      key: `${p.origin.id}-${p.destination.id}`,
      origin: p.origin.name,
      destination: p.destination.name,
      international: p.origin.countryCode !== p.destination.countryCode,
      tiers: p.routes.map((r) => TIER_META[r.tier].label),
    }))
    .sort(
      (a, b) =>
        Number(b.international) - Number(a.international) ||
        a.origin.localeCompare(b.origin) ||
        a.destination.localeCompare(b.destination),
    );

  const activeStates = NIGERIA_STATES.filter((s) => active.has(s.iso)).map((s) => s.name);
  const summary = `Map of Nigeria and its neighbours. Active coverage in ${activeStates.join(", ")}${ghActive ? ", and Greater Accra in Ghana" : ""}. Head office in Calabar. Coming soon: ${comingSoon.map((c) => c.label).join(", ")}.`;

  return (
    <Section labelledBy="coverage-heading" tone="white">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading
            headingId="coverage-heading"
            eyebrow="Coverage and network"
            title="Local, nationwide and across borders."
            highlight={["across borders"]}
            description="Highlighted states have active JMS routes today. The list beside the map is the same data the quote form uses, so if a route is listed, you can book it."
          />
          <Button asChild variant="outline" arrow>
            <Link href="/network">See the full network</Link>
          </Button>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
          <figure className="flex flex-col gap-3 rounded-[28px] bg-slate-50 p-3 md:p-5">
            <div className="relative">
              <svg
                viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
                role="img"
                aria-labelledby="coverage-map-desc"
                className="h-auto w-full"
              >
                <desc id="coverage-map-desc">{summary}</desc>
                <g>
                  {CONTEXT_COUNTRIES.map((c) => (
                    <path
                      key={c.iso}
                      d={c.d}
                      className={
                        c.iso === "GH" && ghActive ? "fill-[#C9D6F7] stroke-white" : "fill-slate-100 stroke-white"
                      }
                      strokeWidth={1.2}
                    />
                  ))}
                  {NIGERIA_STATES.map((s) => (
                    <path
                      key={s.iso}
                      d={s.d}
                      className={active.has(s.iso) ? "fill-blue-700 stroke-white" : "fill-[#DCE3EF] stroke-white"}
                      strokeWidth={1.2}
                    >
                      <title>{`${s.name}${active.has(s.iso) ? ": active coverage" : ""}`}</title>
                    </path>
                  ))}
                </g>
                {CONTEXT_COUNTRIES.map((c) => (
                  <text
                    key={`${c.iso}-label`}
                    x={c.c[0]}
                    y={c.c[1]}
                    textAnchor="middle"
                    className="fill-slate-600 text-[15px] font-semibold"
                  >
                    {c.name}
                  </text>
                ))}
                {hq
                  ? comingSoon.map((c) => {
                      const e = EDGE[c.bearing!];
                      return (
                        <g key={c.id}>
                          <path
                            d={`M${hq[0]} ${hq[1]} L${e.x} ${e.y}`}
                            className="stroke-slate-400"
                            strokeWidth={2}
                            strokeDasharray="6 8"
                            fill="none"
                          />
                          <text
                            x={e.x}
                            y={c.bearing === "north" ? e.y - 6 : e.y - 10}
                            textAnchor={e.anchor}
                            className="fill-slate-600 text-[14px] font-semibold"
                          >
                            {c.label} · coming soon
                          </text>
                        </g>
                      );
                    })
                  : null}
                {arcs.map((a) => (
                  <g key={a.key}>
                    <path
                      d={a.d}
                      fill="none"
                      className="stroke-gold-500"
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.35}
                    />
                  </g>
                ))}
                {[...servedCities.values()].map((c) => {
                  const [x, y] = projectLngLat(c.lng, c.lat);
                  const l = LABEL[c.id] ?? { dx: 9, dy: 4, anchor: "start" as const };
                  return (
                    <g key={c.id}>
                      <circle cx={x} cy={y} r={5} className="fill-white stroke-navy-950" strokeWidth={2} />
                      <text
                        x={x + l.dx}
                        y={y + l.dy}
                        textAnchor={l.anchor}
                        className="fill-navy-950 stroke-white text-[13px] font-semibold [paint-order:stroke]"
                        strokeWidth={3}
                      >
                        {c.name}
                      </text>
                    </g>
                  );
                })}
                {hq ? (
                  <g transform={`translate(${hq[0]} ${hq[1]})`}>
                    <circle r={18} className="fill-gold-500/30" />
                    <path
                      d="M0 0 C-9 -12 -12 -18 -12 -24 A12 12 0 1 1 12 -24 C12 -18 9 -12 0 0Z"
                      className="fill-gold-500 stroke-navy-950"
                      strokeWidth={2}
                    />
                    <circle cy={-24} r={4.5} className="fill-navy-950" />
                  </g>
                ) : null}
              </svg>
              {/* The moving dashes live in their own small layer: animating them inside the
                map SVG repainted all 37 state shapes on every frame (≈4 s of main-thread
                work per 6 s on a throttled phone). Paused while off screen. */}
              <PlayWhenVisible className="group pointer-events-none absolute inset-0 [will-change:transform]">
                <svg viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`} aria-hidden className="h-full w-full">
                  {arcs.map((a) => (
                    <path
                      key={a.key}
                      d={a.d}
                      fill="none"
                      className="animate-route-dash stroke-gold-500 group-data-[playing=false]:[animation-play-state:paused] motion-reduce:animate-none"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeDasharray="10 14"
                    />
                  ))}
                </svg>
              </PlayWhenVisible>
            </div>
            <figcaption className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-slate-600">
              <span className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-3 rounded-sm bg-blue-700" /> Active coverage
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-3 rounded-full bg-gold-500" /> Head office, Calabar
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="h-0.5 w-5 bg-gold-500" /> International corridor
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="h-0 w-5 border-t-2 border-dashed border-slate-400" /> Coming soon
                </span>
              </span>
              <span>{MAP_ATTRIBUTION}</span>
            </figcaption>
            {showPlaceholderLabel && headOffice?.approximateLocation ? (
              <Badge variant="placeholder" className="mx-2 h-auto w-fit shrink whitespace-normal">
                [PLACEHOLDER: head office pin at Calabar city centre until exact location is confirmed]
              </Badge>
            ) : null}
          </figure>
          <div className="rounded-[28px] border border-slate-100 p-5">
            <Suspense>
              <RouteList routes={items} />
            </Suspense>
          </div>
        </div>
        <p className="sr-only">
          Cities served: {[...servedCities.values()].map((c) => `${c.name} (${byId.get(c.id)?.region})`).join(", ")}.
        </p>
      </div>
    </Section>
  );
}
