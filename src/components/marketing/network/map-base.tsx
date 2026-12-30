import { CONTEXT_COUNTRIES, MAP_VIEWBOX, NIGERIA_STATES } from "@/content/geo/west-africa";
import type { LiveMapModel } from "@/lib/network/live-map-view";

/**
 * The land of the live map: Nigeria's states and its neighbours. Rendered on the server, so
 * the outlines never ship as JavaScript. live-map.tsx finds a shape by `data-iso` and lights
 * it with `data-lit`.
 */
export function MapBase({ model }: { model: LiveMapModel }) {
  const open = model.cities.places.filter((p) => p.open);
  const states = new Set(open.map((p) => p.shape));
  const countries = new Set(open.map((p) => p.shape?.slice(0, 2)));
  return (
    <svg viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`} aria-hidden className="absolute inset-0 size-full">
      {CONTEXT_COUNTRIES.map((c) => (
        <path
          key={c.iso}
          d={c.d}
          data-iso={c.iso}
          data-name={c.name}
          data-open={countries.has(c.iso) || undefined}
          className={`${SHAPE} ${countries.has(c.iso) ? "fill-blue-800" : "fill-[#0d1f4c]"}`}
        />
      ))}
      {NIGERIA_STATES.map((s) => (
        <path
          key={s.iso}
          d={s.d}
          data-iso={s.iso}
          data-name={/territory/i.test(s.name) ? s.name : `${s.name} State`}
          data-open={states.has(s.iso) || undefined}
          className={`${SHAPE} ${states.has(s.iso) ? "fill-blue-600 hover:fill-blue-500" : "fill-[#18306f] hover:fill-[#21408c]"}`}
        />
      ))}
      {CONTEXT_COUNTRIES.map((c) => (
        <text
          key={c.iso}
          x={c.c[0]}
          y={c.c[1]}
          textAnchor="middle"
          className="pointer-events-none fill-[#a9b4cc] text-[17px] font-semibold max-md:text-[26px]"
        >
          {c.name}
        </text>
      ))}
    </svg>
  );
}

const SHAPE = "stroke-navy-950 stroke-[1.3] transition-[fill] duration-500 data-lit:fill-gold-400!";
