/** The live map as the globe and the coverage map draw it. Built by ./live-map; safe for client code. */

export const MAP_MODES = ["road", "air", "sea"] as const;
export type MapMode = (typeof MAP_MODES)[number];
export type MapSpeed = "calm" | "normal" | "lively";

/** The same key in both directions. */
export const pairKey = (a: string, b: string) => (a < b ? `${a}~${b}` : `${b}~${a}`);

export type MapPlace = {
  id: string;
  name: string;
  /** State or country, for the line under the name. */
  area: string;
  lat: number;
  lng: number;
  /** The outline that lights up: ISO 3166-2 for a state, ISO 3166-1 for a country. */
  shape: string | null;
  /** JMS delivers here. The others are announced: "coming soon". */
  open: boolean;
  /** On an active route, so it can be booked online once that route has a price. */
  bookable: boolean;
};
export type MapLink = {
  id: string;
  from: string;
  to: string;
  mode: MapMode;
  /** JMS carries between these two. The others are announced: "coming soon". */
  open: boolean;
  /** Has an approved price, so it can be quoted and booked online. */
  priced: boolean;
  /** The services on its active route. Empty: arranged by the team, not booked online. */
  services: string[];
};
/** One tab: a country with its cities, or the world with its countries. */
export type MapView = { id: string; label: string; places: MapPlace[]; links: MapLink[] };
export type LiveMapModel = {
  views: MapView[];
  /** City by city, across borders: what the flat map draws. */
  cities: Pick<MapView, "places" | "links">;
  speed: MapSpeed;
  autoplay: boolean;
};

export const WORLD = "world";

/**
 * Where the plane goes next: along a connection from here, to the place it has not been to
 * for longest. `trail` lists the places visited, the latest last.
 */
export function nextStop(view: Pick<MapView, "links">, at: string, trail: readonly string[]): string | null {
  const options = view.links.flatMap((l) => (l.from === at ? [l.to] : l.to === at ? [l.from] : []));
  let best: string | null = null;
  let oldest = Infinity;
  for (const id of options) {
    const seen = trail.lastIndexOf(id);
    if (seen < oldest) [best, oldest] = [id, seen];
  }
  return best;
}
