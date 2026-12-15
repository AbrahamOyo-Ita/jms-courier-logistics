import {
  CONTEXT_COUNTRIES,
  MAP_ATTRIBUTION,
  MAP_VIEWBOX,
  NIGERIA_STATES,
  projectLngLat,
} from "@/content/geo/west-africa";
import type { City, Office } from "@/lib/network/types";
import { Badge } from "@/components/ui/badge";

/**
 * Small static locator map: the region with each office pinned. Pure SVG from the same
 * boundaries as the coverage map, so there is no third-party map script on the page.
 */
export function OfficeLocatorMap({
  offices,
  cities,
  showPlaceholderLabel,
}: {
  offices: Office[];
  cities: City[];
  showPlaceholderLabel: boolean;
}) {
  const cityById = new Map(cities.map((c) => [c.id, c]));
  const officeStates = new Set(offices.map((o) => cityById.get(o.cityId)?.regionIso).filter(Boolean));
  const desc = `Map of Nigeria and neighbouring countries with JMS offices marked: ${offices
    .map((o) => `${o.name}, ${o.address}`)
    .join("; ")}.`;
  return (
    <figure className="flex flex-col gap-3 rounded-[28px] bg-slate-50 p-3 md:p-5">
      <svg
        viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
        role="img"
        aria-labelledby="office-map-desc"
        className="h-auto w-full"
      >
        <desc id="office-map-desc">{desc}</desc>
        {CONTEXT_COUNTRIES.map((c) => (
          <path key={c.iso} d={c.d} className="fill-slate-100 stroke-white" strokeWidth={1.2} />
        ))}
        {NIGERIA_STATES.map((s) => (
          <path
            key={s.iso}
            d={s.d}
            className={officeStates.has(s.iso) ? "fill-blue-700 stroke-white" : "fill-[#DCE3EF] stroke-white"}
            strokeWidth={1.2}
          />
        ))}
        {offices.map((o) => {
          const [x, y] = projectLngLat(o.lng, o.lat);
          const city = cityById.get(o.cityId);
          return (
            <g key={o.id} transform={`translate(${x} ${y})`}>
              <circle r={22} className="fill-gold-500/30" />
              <path
                d="M0 0 C-11 -14 -14 -21 -14 -28 A14 14 0 1 1 14 -28 C14 -21 11 -14 0 0Z"
                className="fill-gold-500 stroke-navy-950"
                strokeWidth={2}
              />
              <circle cy={-28} r={5} className="fill-navy-950" />
              <text
                x={20}
                y={-20}
                className="fill-navy-950 stroke-white text-[18px] font-bold [paint-order:stroke]"
                strokeWidth={4}
              >
                {city?.name ?? o.name}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-full bg-gold-500" /> JMS office
        </span>
        <span>{MAP_ATTRIBUTION}</span>
      </figcaption>
      {showPlaceholderLabel && offices.some((o) => o.approximateLocation) ? (
        <Badge variant="placeholder" className="mx-2 w-fit">
          [PLACEHOLDER: office pin at city centre until the exact location is confirmed]
        </Badge>
      ) : null}
    </figure>
  );
}
