import {
  CONTEXT_COUNTRIES,
  MAP_ATTRIBUTION,
  MAP_VIEWBOX,
  NIGERIA_STATES,
  projectLngLat,
} from "@/content/geo/west-africa";
import { cn } from "@/lib/utils";
import type { City, Office } from "@/lib/network/types";
import { Badge } from "@/components/ui/badge";
import { OfficePin } from "./office-pin";

/**
 * Where the offices are. Nigeria is solid blue with each office's state in gold; the
 * countries around it are drawn in dots, so they read as the wider region and not as part
 * of the answer. Pure SVG from the same boundaries as the coverage map: no map script.
 */
export function OfficeLocatorMap({
  offices,
  cities,
  showPlaceholderLabel,
  className,
}: {
  offices: Office[];
  cities: City[];
  showPlaceholderLabel: boolean;
  className?: string;
}) {
  const cityById = new Map(cities.map((c) => [c.id, c]));
  const officeStates = new Set(offices.map((o) => cityById.get(o.cityId)?.regionIso).filter(Boolean));
  const desc = `Map of Nigeria and neighbouring countries with JMS offices marked: ${offices
    .map((o) => `${o.name}, ${o.address}`)
    .join("; ")}.`;
  return (
    <figure className={cn("relative flex flex-col overflow-hidden rounded-[28px] bg-[#E4ECFF]", className)}>
      <div className="relative min-h-0 flex-1 p-4 md:p-6">
        <svg
          viewBox={`20 8 ${MAP_VIEWBOX.width - 40} ${MAP_VIEWBOX.height - 8}`}
          role="img"
          aria-labelledby="office-map-desc"
          className="h-auto w-full lg:absolute lg:inset-6 lg:h-[calc(100%-48px)] lg:w-[calc(100%-48px)]"
        >
          <desc id="office-map-desc">{desc}</desc>
          <defs>
            <pattern id="office-map-dots" width={9} height={9} patternUnits="userSpaceOnUse">
              <circle cx={4.5} cy={4.5} r={2.6} className="fill-blue-500" opacity={0.5} />
            </pattern>
          </defs>
          {CONTEXT_COUNTRIES.map((c) => (
            <g key={c.iso}>
              <path d={c.d} fill="url(#office-map-dots)" />
              <NameTag x={c.c[0]} y={c.c[1]} name={c.name} />
            </g>
          ))}
          {NIGERIA_STATES.map((s) => (
            <path
              key={s.iso}
              d={s.d}
              className={cn("stroke-[#E4ECFF]", officeStates.has(s.iso) ? "fill-gold-400" : "fill-blue-700")}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          ))}
          {offices.map((o) => {
            const [x, y] = projectLngLat(o.lng, o.lat);
            const name = cityById.get(o.cityId)?.name ?? o.name;
            const w = name.length * 13 + 32;
            return (
              <g key={o.id} transform={`translate(${x} ${y})`}>
                <g className="max-sm:scale-[1.7]">
                  <OfficePin />
                  <g transform="translate(30 -56)">
                    <rect width={w} height={38} rx={19} className="fill-navy-950" />
                    <text
                      x={w / 2}
                      y={26}
                      textAnchor="middle"
                      className="fill-white font-display text-[21px] font-bold"
                    >
                      {name}
                    </text>
                  </g>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pb-5 text-[13px] text-slate-600 md:px-7">
        <Key className="bg-gold-400">State with a JMS office</Key>
        <Key className="bg-blue-700">Nigeria</Key>
        <Key className="bg-[radial-gradient(circle,var(--blue-500)_34%,transparent_38%)] bg-[length:4px_4px]">
          {CONTEXT_COUNTRIES.map((c) => c.name).join(", ")}
        </Key>
        <span className="basis-full text-xs 2xl:ml-auto 2xl:basis-auto">{MAP_ATTRIBUTION}</span>
      </figcaption>
      {showPlaceholderLabel && offices.some((o) => o.approximateLocation) ? (
        <Badge variant="placeholder" className="mx-5 mb-5 w-fit">
          [PLACEHOLDER: office pin at city centre until the exact location is confirmed]
        </Badge>
      ) : null}
    </figure>
  );
}

function Key({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className={cn("size-3 rounded-full", className)} />
      {children}
    </span>
  );
}

/** A neighbour's name on a small clear plate, so the dots never run through the letters. */
function NameTag({ x, y, name }: { x: number; y: number; name: string }) {
  const w = name.length * 10.5 + 18;
  return (
    <g transform={`translate(${x} ${y})`} className="max-sm:hidden">
      <rect x={-w / 2} y={-15} width={w} height={30} rx={15} className="fill-[#E4ECFF]" />
      <text textAnchor="middle" y={6} className="fill-blue-800 text-[17px] font-semibold">
        {name}
      </text>
    </g>
  );
}
