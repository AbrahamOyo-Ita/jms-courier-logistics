import { describe, expect, it } from "vitest";

import {
  buildLiveMap,
  corridorsFrom,
  DEFAULT_LIVE_MAP,
  liveMapConfigSchema,
  nextStop,
  WORLD,
  type LiveMapConfig,
  type MapNetwork,
} from "./live-map";
import { STATE_CAPITALS } from "./nigeria";
import { CITIES, ROUTES } from "./seed";

const net: MapNetwork = { cities: CITIES, routes: ROUTES };
const build = (patch: Partial<LiveMapConfig> = {}, network = net) =>
  buildLiveMap(network, liveMapConfigSchema.parse({ ...DEFAULT_LIVE_MAP, ...patch }));
const view = (model: ReturnType<typeof build>, id: string) => model.views.find((v) => v.id === id)!;

describe("live map", () => {
  it("has a tab for Nigeria first and the world last", () => {
    const { views } = build();
    expect(views[0]!.id).toBe("NG");
    expect(views.at(-1)!.id).toBe(WORLD);
  });

  it("connects states, each pair once, and never a city to itself", () => {
    const ng = view(build(), "NG");
    expect(ng.places.find((p) => p.id === "kano")).toMatchObject({ shape: "NG-KN", area: "Kano", open: true });
    expect(new Set(ng.links.map((l) => l.id)).size).toBe(ng.links.length);
    expect(ng.links.every((l) => l.open && l.from !== l.to)).toBe(true);
  });

  it("covers all 36 states and the FCT, each once, without making them bookable", () => {
    const ng = view(build(), "NG");
    expect(ng.places.map((p) => p.shape).sort()).toEqual(STATE_CAPITALS.map((s) => s.iso).sort());
    const yola = ng.places.find((p) => p.id === "yola")!;
    expect(yola).toMatchObject({ area: "Adamawa", open: true, bookable: false });
    const links = ng.links.filter((l) => l.from === "yola" || l.to === "yola");
    expect(links.length).toBeGreaterThanOrEqual(2);
    expect(links.every((l) => !l.priced && l.services.length === 0)).toBe(true);
    // Staff can go back to bookable cities only, or leave one state out.
    expect(view(build({ nationwide: false }), "NG").places.every((p) => p.bookable)).toBe(true);
    expect(view(build({ hiddenPlaces: ["yola"] }), "NG").places.some((p) => p.id === "yola")).toBe(false);
  });

  it("shows countries on the world view: bookable, priced on request, or announced", () => {
    const world = view(build(), WORLD);
    const link = (code: string) => world.links.find((l) => l.from === code || (l.to === code && code !== "NG"));
    expect(link("GH")).toMatchObject({ open: true, mode: "air" });
    // Served, but without a route: never bookable online (A5 rule 1).
    expect(link("GB")).toMatchObject({ open: true, priced: false, services: [] });
    expect(world.places.find((p) => p.id === "GB")).toMatchObject({
      name: "United Kingdom",
      open: true,
      bookable: false,
    });
    expect(world.places.filter((p) => p.open)).toHaveLength(6);
    const announced = view(build({ places: DEFAULT_LIVE_MAP.places.map((p) => ({ ...p, served: false })) }), WORLD);
    expect(
      announced.places
        .filter((p) => p.open)
        .map((p) => p.id)
        .sort(),
    ).toEqual(["GH", "NG"]);
  });

  it("never lets staff mark a connection bookable: only an active route does", () => {
    const places = [
      ...DEFAULT_LIVE_MAP.places,
      { id: "jos", name: "Jos", countryCode: "NG", regionIso: "NG-PL", lat: 9.9, lng: 8.9, served: false },
    ];
    const links = [
      ...DEFAULT_LIVE_MAP.links,
      { from: "abuja", to: "jos", mode: "road" as const },
      { from: "abuja", to: "lagos", mode: "air" as const },
    ];
    const ng = view(build({ places, links, nationwide: false }), "NG");
    expect(ng.links.find((l) => l.id === "abuja~jos")).toMatchObject({ open: false, services: [] });
    expect(ng.places.find((p) => p.id === "jos")).toMatchObject({ open: false });
    // Already bookable: the route's own details win, and it is not drawn twice.
    expect(ng.links.filter((l) => l.id === "abuja~lagos")).toMatchObject([{ open: true, mode: "road" }]);
  });

  it("moves and renames a bookable city, and hides places and connections", () => {
    const moved = {
      id: "lagos",
      name: "Ikeja",
      countryCode: "NG",
      regionIso: "NG-LA",
      lat: 6.6,
      lng: 3.35,
      served: false,
    };
    const ng = view(build({ places: [moved], links: [], hiddenPlaces: ["kano"], hiddenLinks: ["abuja~uyo"] }), "NG");
    expect(ng.places.find((p) => p.id === "lagos")).toMatchObject({ name: "Ikeja", lat: 6.6, open: true });
    expect(ng.places.some((p) => p.id === "kano")).toBe(false);
    expect(ng.links.some((l) => l.id.includes("kano") || l.id === "abuja~uyo")).toBe(false);
  });

  it("survives a connection whose place was removed, and an empty network", () => {
    expect(
      view(build({ places: [] }), WORLD)
        .places.map((p) => p.id)
        .sort(),
    ).toEqual(["GH", "NG"]);
    const empty = buildLiveMap(
      { cities: [], routes: [] },
      { ...DEFAULT_LIVE_MAP, places: [], links: [], nationwide: false },
    );
    expect(empty.views).toEqual([]);
  });

  it("keeps an active route without a price on the map, but not for booking online", () => {
    const routes = ROUTES.map((r) => ({ ...r, priced: r.originCityId === "abuja" && r.destinationCityId === "lagos" }));
    const model = build({}, { cities: CITIES, routes });
    const link = (id: string) => model.cities.links.find((l) => l.id === id);
    expect(link("abuja~lagos")).toMatchObject({ open: true, priced: true });
    expect(link("abuja~kano")).toMatchObject({ open: true, priced: false });
    expect(view(model, WORLD).links.find((l) => l.open)).toMatchObject({ priced: false });
  });

  it("rejects bad settings", () => {
    const bad = (patch: object) => liveMapConfigSchema.safeParse({ ...DEFAULT_LIVE_MAP, ...patch }).success;
    expect(bad({ links: [{ from: "NG", to: "NG", mode: "air" }] })).toBe(false);
    expect(bad({ places: [DEFAULT_LIVE_MAP.places[0], DEFAULT_LIVE_MAP.places[0]] })).toBe(false);
    expect(bad({ places: [{ ...DEFAULT_LIVE_MAP.places[0], lat: 200 }] })).toBe(false);
  });

  it("names the corridors for the network page", () => {
    const corridors = corridorsFrom(build());
    expect(corridors.find((c) => c.status === "active")?.label).toBe("Nigeria ↔ Ghana");
    expect(corridors.filter((c) => c.status === "on_request").map((c) => c.label)).toEqual([
      "United Kingdom",
      "United Arab Emirates",
      "South Africa",
      "United States",
    ]);
  });

  it("tours every place before going back to one", () => {
    const ng = view(build(), "NG");
    let at = "lagos";
    const trail = [at];
    for (let i = 1; i < ng.places.length * 4; i++) trail.push((at = nextStop(ng, at, trail)!));
    expect(new Set(trail).size).toBe(ng.places.length);
    expect(nextStop({ links: [] }, "lagos", [])).toBeNull();
  });
});
