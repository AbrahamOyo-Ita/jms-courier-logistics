import { z } from "zod";

import { TIER_META, type City, type Corridor, type Route, type ServiceTier } from "./types";
import { capitalId, STATE_CAPITALS } from "./nigeria";
import {
  MAP_MODES,
  pairKey,
  WORLD,
  type LiveMapModel,
  type MapLink,
  type MapMode,
  type MapPlace,
  type MapView,
} from "./live-map-view";

export * from "./live-map-view";

/**
 * The live map: what the globe and the coverage map on the public site draw.
 *
 * What can be booked online always comes from the active routes in the route table (A5 rule
 * 1). Around that, the map shows where else JMS delivers: every state in Nigeria, and the
 * places staff mark as served at /admin/live-map. Those lead to "Ask for a price", never to
 * a booking. Anything else staff add shows as "coming soon". Once a matching route is active,
 * a place becomes bookable by itself.
 */

const placeId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and hyphens")
  .max(60);
const countryCode = z.string().regex(/^[A-Z]{2}$/, "Choose a country");
/** One end of a connection: a place, or a whole country by its code. */
const endpoint = z.union([placeId, countryCode]);

export const mapPlaceSchema = z.object({
  id: placeId,
  name: z.string().trim().min(2, "Enter a name").max(60),
  countryCode,
  /** ISO 3166-2, for example NG-KN. This is the state that lights up. */
  regionIso: z
    .string()
    .regex(/^[A-Z]{2}-[A-Z0-9]{1,3}$/)
    .nullable(),
  lat: z.number().min(-60, "Latitude is between -60 and 80").max(80, "Latitude is between -60 and 80"),
  lng: z.number().min(-180, "Longitude is between -180 and 180").max(180, "Longitude is between -180 and 180"),
  /** JMS delivers here now, priced on request. Otherwise it is announced as coming soon. */
  served: z.boolean().default(false),
});
export type MapPlaceInput = z.infer<typeof mapPlaceSchema>;

export const mapLinkSchema = z
  .object({ from: endpoint, to: endpoint, mode: z.enum(MAP_MODES) })
  .refine((l) => l.from !== l.to, "A connection needs two different places");

export const liveMapConfigSchema = z
  .object({
    /** Extra places, or a bookable city (same id) with a new name or position. */
    places: z.array(mapPlaceSchema).max(120),
    links: z.array(mapLinkSchema).max(300),
    /** Bookable cities and connections (see `pairKey`) to leave off the map. */
    hiddenPlaces: z.array(placeId).max(200),
    hiddenLinks: z.array(z.string().max(130)).max(400),
    /** Show the capital of every Nigerian state, not only the bookable cities. */
    nationwide: z.boolean().default(true),
    speed: z.enum(["calm", "normal", "lively"]),
    /** Planes and vans travel by themselves until a visitor takes over. */
    autoplay: z.boolean(),
  })
  .superRefine((c, ctx) => {
    const seen = new Set<string>();
    c.places.forEach((p, i) => {
      if (seen.has(p.id))
        ctx.addIssue({ code: "custom", message: `“${p.name}” is on the map twice`, path: ["places", i] });
      seen.add(p.id);
    });
  });
export type LiveMapConfig = z.infer<typeof liveMapConfigSchema>;

/** Used until staff save their own version. */
export const DEFAULT_LIVE_MAP: LiveMapConfig = {
  places: [
    { id: "united-kingdom", name: "London", countryCode: "GB", regionIso: null, lat: 51.5, lng: -0.13, served: true },
    {
      id: "united-arab-emirates",
      name: "Dubai",
      countryCode: "AE",
      regionIso: null,
      lat: 25.2,
      lng: 55.27,
      served: true,
    },
    {
      id: "south-africa",
      name: "Johannesburg",
      countryCode: "ZA",
      regionIso: null,
      lat: -26.2,
      lng: 28.05,
      served: true,
    },
    { id: "united-states", name: "New York", countryCode: "US", regionIso: null, lat: 40.7, lng: -74, served: true },
  ],
  links: [
    { from: "NG", to: "united-kingdom", mode: "air" },
    { from: "NG", to: "united-arab-emirates", mode: "air" },
    { from: "NG", to: "south-africa", mode: "air" },
    { from: "NG", to: "united-states", mode: "air" },
  ],
  hiddenPlaces: [],
  hiddenLinks: [],
  nationwide: true,
  speed: "normal",
  autoplay: true,
};

const MODE: Record<ServiceTier, MapMode> = {
  express: "road",
  standard: "road",
  air_express: "air",
  road: "road",
  sea: "sea",
};
/** The most telling way to travel, when a connection has several. */
const mainMode = (tiers: ServiceTier[]): MapMode =>
  tiers.some((t) => MODE[t] === "air") ? "air" : tiers.some((t) => MODE[t] === "road") ? "road" : "sea";

/** Countries are drawn at their middle, not at one city: JMS is not tied to one place. */
const COUNTRY_MIDDLE: Record<string, [lat: number, lng: number]> = { NG: [9.4, 8.1], GH: [7.7, -1.04] };

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => countryNames.of(code) ?? code;

type Point = MapPlaceInput & { region: string | null };
/** What the map needs to know about the network. A route can be active before it has a price. */
export type MapNetwork = {
  cities: City[];
  routes: (Pick<Route, "originCityId" | "destinationCityId" | "tier" | "isActive"> & { priced?: boolean })[];
};

/** Good enough to compare distances inside one country. */
const distance = (a: Point, b: Point) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180));

/** How many connections each place has. */
function reachOf(links: readonly MapLink[]): Map<string, number> {
  const reach = new Map<string, number>();
  for (const id of links.flatMap((l) => [l.from, l.to])) reach.set(id, (reach.get(id) ?? 0) + 1);
  return reach;
}

/** The tour and the lists take the best connected places first, so no single city leads by accident. */
const busiestFirst = (links: readonly MapLink[], reach: Map<string, number>) => {
  const weight = (l: MapLink) => reach.get(l.from)! + reach.get(l.to)!;
  return [...links].sort((a, b) => weight(b) - weight(a));
};

export function buildLiveMap(net: MapNetwork, config: LiveMapConfig): LiveMapModel {
  const hiddenPlaces = new Set(config.hiddenPlaces);
  const hiddenLinks = new Set(config.hiddenLinks);

  // Every place that can be drawn: bookable cities first, then what staff added or moved.
  const points = new Map<string, Point>();
  const fromCity = (c: City): Point => ({ ...c, regionIso: c.regionIso || null, region: c.region, served: true });
  const cityById = new Map(net.cities.map((c) => [c.id, c]));
  const open = new Map<string, { from: string; to: string; tiers: Set<ServiceTier>; priced: boolean }>();
  for (const r of net.routes) {
    const [origin, destination] = [cityById.get(r.originCityId), cityById.get(r.destinationCityId)];
    if (!r.isActive || !origin || !destination || origin.id === destination.id) continue;
    if (hiddenPlaces.has(origin.id) || hiddenPlaces.has(destination.id)) continue;
    const key = pairKey(origin.id, destination.id);
    if (hiddenLinks.has(key)) continue;
    points.set(origin.id, fromCity(origin));
    points.set(destination.id, fromCity(destination));
    const link = open.get(key) ?? { from: origin.id, to: destination.id, tiers: new Set<ServiceTier>(), priced: false };
    link.tiers.add(r.tier);
    link.priced ||= r.priced !== false;
    open.set(key, link);
  }
  const bookable = new Set(points.keys());
  for (const p of config.places)
    if (!hiddenPlaces.has(p.id)) {
      const region = points.get(p.id)?.region ?? STATE_CAPITALS.find((s) => s.iso === p.regionIso)?.state ?? null;
      points.set(p.id, { ...p, region, served: p.served || bookable.has(p.id) });
    }

  // Every state without a place of its own yet gets its capital, joined to its neighbours.
  const nationwide: { from: string; to: string }[] = [];
  if (config.nationwide) {
    const has = new Set([...points.values()].filter((p) => p.served).map((p) => p.regionIso));
    const added = STATE_CAPITALS.filter((s) => !has.has(s.iso) && !hiddenPlaces.has(capitalId(s.name)));
    for (const { iso, state, ...s } of added) {
      const id = capitalId(s.name);
      points.set(id, { ...s, id, countryCode: "NG", regionIso: iso, region: state, served: true });
    }
    const home = [...points.values()].filter((p) => p.countryCode === "NG" && p.served);
    for (const { name } of added) {
      const from = points.get(capitalId(name))!;
      const near = home.filter((p) => p !== from).sort((a, b) => distance(from, a) - distance(from, b));
      const hub = near.find((p) => bookable.has(p.id));
      for (const to of new Set([...near.slice(0, 2), ...(hub ? [hub] : [])]))
        nationwide.push({ from: from.id, to: to.id });
    }
  }

  const isCountry = (end: string) => /^[A-Z]{2}$/.test(end);
  const countryOf = (end: string) => (isCountry(end) ? end : points.get(end)?.countryCode);
  const servedCountries = new Set([...points.values()].filter((p) => p.served).map((p) => p.countryCode));
  const isServed = (end: string) => (isCountry(end) ? servedCountries.has(end) : Boolean(points.get(end)?.served));

  const domestic = new Map<string, MapLink[]>();
  const cityLinks: MapLink[] = [];
  const world = new Map<string, MapLink & { tiers: Set<ServiceTier> }>();
  const addWorld = (a: string, b: string, mode: MapMode, tiers: Iterable<ServiceTier>, isOpen: boolean) => {
    const id = pairKey(a, b);
    const link = world.get(id) ?? {
      id,
      from: a,
      to: b,
      mode,
      open: false,
      priced: false,
      services: [],
      tiers: new Set(),
    };
    for (const t of tiers) link.tiers.add(t);
    if (isOpen) {
      link.open = true;
      if (link.tiers.size) link.mode = mainMode([...link.tiers]);
      link.services = [...link.tiers].map((t) => TIER_META[t].label);
    }
    world.set(id, link);
    return link;
  };
  const addDomestic = (country: string, link: MapLink) =>
    domestic.set(country, [...(domestic.get(country) ?? []), link]);

  for (const [id, { from, to, tiers, priced }] of open) {
    const [a, b] = [points.get(from)!.countryCode, points.get(to)!.countryCode];
    const services = [...tiers].map((t) => TIER_META[t].label);
    const link: MapLink = { id, from, to, mode: mainMode([...tiers]), open: true, priced, services };
    cityLinks.push(link);
    if (a === b) addDomestic(a, link);
    else addWorld(a, b, "road", tiers, true).priced ||= priced;
  }
  for (const l of [...config.links, ...nationwide.map((n) => ({ ...n, mode: "road" as const }))]) {
    const [a, b] = [countryOf(l.from), countryOf(l.to)];
    if (!a || !b) continue; // One end was removed or hidden.
    const id = pairKey(l.from, l.to);
    // Bookable already, hidden, or added twice.
    if (open.has(id) || hiddenLinks.has(id) || cityLinks.some((c) => c.id === id)) continue;
    const served = isServed(l.from) && isServed(l.to);
    const link: MapLink = { id, from: l.from, to: l.to, mode: l.mode, open: served, priced: false, services: [] };
    if (a !== b) addWorld(a, b, l.mode, [], served);
    else if (isCountry(l.from) || isCountry(l.to)) continue;
    else addDomestic(a, link);
    cityLinks.push(link);
  }

  const toPlace = (p: Point): MapPlace => ({
    id: p.id,
    name: p.name,
    area: p.region && p.region !== p.regionIso ? p.region : countryName(p.countryCode),
    lat: p.lat,
    lng: p.lng,
    shape: p.regionIso,
    open: p.served,
    bookable: bookable.has(p.id),
  });
  const reach = reachOf(cityLinks);
  const ends = new Set(reach.keys());
  const cities = {
    links: busiestFirst(cityLinks, reach),
    places: [
      ...[...points.values()]
        .filter((p) => ends.has(p.id))
        .map((p) => ({
          ...toPlace(p),
          // Away from the states on the map, the country says more than the airport's city.
          ...(p.regionIso || bookable.has(p.id) ? null : { name: countryName(p.countryCode), area: "" }),
        })),
      ...[...ends].filter(isCountry).map((code): MapPlace => {
        const [lat, lng] = COUNTRY_MIDDLE[code] ?? [0, 0];
        return {
          id: code,
          name: countryName(code),
          area: "",
          lat,
          lng,
          shape: null,
          open: servedCountries.has(code),
          bookable: false,
        };
      }),
    ].sort((a, b) => Number(b.bookable) - Number(a.bookable) || reach.get(b.id)! - reach.get(a.id)!),
  };

  const views: MapView[] = [...domestic]
    .map(([country, links]): MapView => {
      const used = reachOf(links);
      return {
        id: country,
        label: countryName(country),
        // The tour takes the busiest connections first.
        links: busiestFirst(links, used),
        // Bookable cities first, the best connected at the top. The lists beside the globe keep
        // this order, and the tour starts at the first.
        places: [...points.values()]
          .filter((p) => used.has(p.id))
          .map(toPlace)
          .sort((a, b) => Number(b.bookable) - Number(a.bookable) || used.get(b.id)! - used.get(a.id)!),
      };
    })
    // Home first, then the countries with the most to show.
    .sort((a, b) => Number(b.id === "NG") - Number(a.id === "NG") || b.places.length - a.places.length);

  if (world.size) {
    const links = [...world.values()].map(({ tiers: _tiers, ...l }) => l);
    const codes = [...new Set(links.flatMap((l) => [l.from, l.to]))];
    views.push({
      id: WORLD,
      label: "International",
      links,
      places: codes.map((code) => {
        const own = [...points.values()].find((p) => p.countryCode === code);
        const [lat, lng] = COUNTRY_MIDDLE[code] ?? (own ? [own.lat, own.lng] : [0, 0]);
        return {
          id: code,
          name: countryName(code),
          area: "",
          lat,
          lng,
          shape: code,
          open: links.some((l) => l.open && (l.from === code || l.to === code)),
          bookable: links.some((l) => l.services.length > 0 && (l.from === code || l.to === code)),
        };
      }),
    });
  }
  return { views, cities, speed: config.speed, autoplay: config.autoplay };
}

/** International corridors for the network page's text, from the same data as the map. */
export function corridorsFrom(model: LiveMapModel): Corridor[] {
  const world = model.views.find((v) => v.id === WORLD);
  if (!world) return [];
  const name = (id: string) => world.places.find((p) => p.id === id)?.name ?? id;
  return world.links.map((l) => {
    const other = l.from === "NG" ? l.to : l.to === "NG" ? l.from : null;
    return l.services.length
      ? { id: l.id, label: other ? `Nigeria ↔ ${name(other)}` : `${name(l.from)} ↔ ${name(l.to)}`, status: "active" }
      : {
          id: l.id,
          label: other ? name(other) : `${name(l.from)} ↔ ${name(l.to)}`,
          status: l.open ? "on_request" : "coming_soon",
        };
  });
}
