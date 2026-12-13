import { describe, expect, it } from "vitest";

import { CITIES, COUNTRIES, ROUTES } from "./seed";
import {
  activeRegionIsos,
  destinationsFrom,
  formatTransit,
  isServiceable,
  originCities,
  routePairs,
  routesBetween,
  transitWindowByTier,
} from "./serviceability";

const net = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };

describe("seeded launch network", () => {
  it("serves Calabar local, Nigeria domestic and Lagos ↔ Accra", () => {
    expect(isServiceable(net, "calabar", "calabar")).toBe(true);
    expect(isServiceable(net, "calabar", "kano")).toBe(true);
    expect(isServiceable(net, "ibadan", "port-harcourt")).toBe(true);
    expect(isServiceable(net, "lagos", "accra")).toBe(true);
    expect(isServiceable(net, "accra", "lagos")).toBe(true);
  });
  it("does not serve unseeded pairs", () => {
    expect(isServiceable(net, "uyo", "uyo")).toBe(false); // only Calabar has local delivery
    expect(isServiceable(net, "calabar", "accra")).toBe(false);
    expect(isServiceable(net, "accra", "kumasi")).toBe(false);
    expect(isServiceable(net, "kumasi", "lagos")).toBe(false);
  });
  it("only offers origins with active outbound routes", () => {
    const ids = originCities(net).map((c) => c.id);
    expect(ids).toContain("accra");
    expect(ids).not.toContain("kumasi");
  });
  it("destinations follow the origin", () => {
    expect(destinationsFrom(net, "accra").map((c) => c.id)).toEqual(["lagos"]);
    const fromLagos = destinationsFrom(net, "lagos").map((c) => c.id);
    expect(fromLagos).toContain("accra");
    expect(fromLagos).not.toContain("lagos");
  });
  it("Lagos → Accra offers air and road, both with customs", () => {
    const routes = routesBetween(net, "lagos", "accra");
    expect(routes.map((r) => r.tier).sort()).toEqual(["air_express", "road"]);
    expect(routes.every((r) => r.requiresCustoms)).toBe(true);
  });
  it("ignores inactive routes", () => {
    const off = {
      ...net,
      routes: ROUTES.map((r) =>
        r.originCityId === "lagos" && r.destinationCityId === "accra" ? { ...r, isActive: false } : r,
      ),
    };
    expect(isServiceable(off, "lagos", "accra")).toBe(false);
  });
  it("every seeded route is marked placeholder until JMS confirms rates", () => {
    expect(ROUTES.every((r) => r.placeholder)).toBe(true);
  });
  it("route ids are unique", () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
  });
  it("highlights only regions that are actually served", () => {
    const isos = activeRegionIsos(net);
    expect(isos.has("NG-CR")).toBe(true);
    expect(isos.has("NG-KN")).toBe(true);
    expect(isos.has("NG-BO")).toBe(false); // Borno: no seeded city
    expect(isos.has("GH-AH")).toBe(false); // Kumasi: no route
  });
  it("lists city pairs with their tiers", () => {
    const lagosAccra = routePairs(net).find((p) => p.origin.id === "lagos" && p.destination.id === "accra");
    expect(lagosAccra?.routes).toHaveLength(2);
  });
  it("reports transit windows per tier", () => {
    const w = transitWindowByTier(net);
    expect(w.get("express")).toMatchObject({ min: 0, max: 2, placeholder: true });
    expect(w.has("sea")).toBe(false);
  });
});

describe("formatTransit", () => {
  it.each([
    [0, 0, "Same day"],
    [0, 1, "Same day to 1 day"],
    [2, 2, "2 days"],
    [1, 1, "1 day"],
    [2, 5, "2–5 days"],
  ])("%i–%i → %s", (min, max, out) => {
    expect(formatTransit(min, max)).toBe(out);
  });
});
