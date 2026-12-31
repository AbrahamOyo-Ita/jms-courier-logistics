import { COUNTRY_SHAPES } from "@/content/geo/countries";
import { NIGERIA_STATES, unprojectXY } from "@/content/geo/west-africa";
import { decodeRings } from "@/lib/marketing/globe";

/** Countries and Nigerian states to choose from at /admin/live-map, each with a starting point for its pin. */
export type MapRegion = { code: string; name: string; lat: number; lng: number };

const round = (n: number) => Math.round(n * 100) / 100;

/** The middle of the largest outline, so France starts in Europe and not in South America. */
function middle(rings: [number, number][][]): [lng: number, lat: number] {
  let best = { size: -1, at: [0, 0] as [number, number] };
  for (const ring of rings) {
    const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    const [west, east, south, north] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const size = (east - west) * (north - south);
    if (size > best.size) best = { size, at: [(west + east) / 2, (south + north) / 2] };
  }
  return best.at;
}

export function mapCountries(): MapRegion[] {
  return COUNTRY_SHAPES.filter(([code]) => /^[A-Z]{2}$/.test(code))
    .map(([code, name, rings]) => {
      const [lng, lat] = middle(decodeRings(rings));
      return { code, name, lat: round(lat), lng: round(lng) };
    })
    .filter((c) => c.lat > -60 && c.lat < 80)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function mapStates(): MapRegion[] {
  return NIGERIA_STATES.map((s) => {
    const [lng, lat] = unprojectXY(...s.c);
    return { code: s.iso, name: s.name, lat: round(lat), lng: round(lng) };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
