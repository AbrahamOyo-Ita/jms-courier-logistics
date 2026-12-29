import { describe, expect, it } from "vitest";

import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";
import type { NetworkSnapshot } from "@/lib/network/serviceability";
import {
  EMPTY_FILTERS,
  buildRouteRows,
  filterRouteRows,
  reconcileFilters,
  routeFilterOptions,
  type RouteRow,
} from "./routes";

const net: NetworkSnapshot = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
const rows = buildRouteRows(net);

describe("buildRouteRows", () => {
  it("includes every active route and nothing else", () => {
    expect(rows).toHaveLength(ROUTES.filter((r) => r.isActive).length);
    const inactive: NetworkSnapshot = {
      ...net,
      routes: ROUTES.map((r, i) => (i === 0 ? { ...r, isActive: false } : r)),
    };
    expect(buildRouteRows(inactive)).toHaveLength(rows.length - 1);
  });

  it("lists international routes first and carries the placeholder flag", () => {
    expect(rows[0].international).toBe(true);
    expect(rows.every((r) => r.placeholder)).toBe(true);
  });

  it("is serialisable and exposes no rate card", () => {
    const json = JSON.parse(JSON.stringify(rows)) as RouteRow[];
    expect(json).toEqual(rows);
    expect(JSON.stringify(rows)).not.toContain("perUnitRate");
  });

  it("prices weight-based routes with the pricing engine", () => {
    const lagosAccraAir = rows.find((r) => r.id === "lagos__accra__air_express");
    expect(lagosAccraAir?.samplePrice).toMatch(/₦|NGN/);
  });
});

describe("filterRouteRows", () => {
  it("returns everything with no filters", () => {
    expect(filterRouteRows(rows, EMPTY_FILTERS)).toHaveLength(rows.length);
  });

  it("filters by origin country", () => {
    const gh = filterRouteRows(rows, { ...EMPTY_FILTERS, originCountry: "GH" });
    expect(gh.length).toBeGreaterThan(0);
    expect(gh.every((r) => r.originCountry === "GH")).toBe(true);
  });

  it("combines origin city, destination and tier", () => {
    const out = filterRouteRows(rows, { originCountry: "NG", originCity: "lagos", destination: "accra", tier: "road" });
    expect(out.map((r) => r.id)).toEqual(["lagos__accra__road"]);
  });

  it("returns nothing for a tier the pair does not offer", () => {
    expect(filterRouteRows(rows, { ...EMPTY_FILTERS, originCity: "calabar", tier: "sea" })).toEqual([]);
  });
});

describe("routeFilterOptions", () => {
  it("narrows destinations to those served from the chosen origin", () => {
    const opts = routeFilterOptions(rows, { ...EMPTY_FILTERS, originCity: "accra" });
    expect(opts.destinations.map((o) => o.value)).toEqual(["lagos"]);
  });

  it("narrows tiers to those on the chosen pair", () => {
    const opts = routeFilterOptions(rows, { ...EMPTY_FILTERS, originCity: "lagos", destination: "accra" });
    expect(opts.tiers.map((t) => t.value)).toEqual(["air_express", "road"]);
  });

  it("offers only cities in the chosen country", () => {
    const opts = routeFilterOptions(rows, { ...EMPTY_FILTERS, originCountry: "GH" });
    expect(opts.originCities.map((c) => c.value)).toEqual(["accra"]);
  });
});

describe("reconcileFilters", () => {
  it("clears a city outside the chosen country", () => {
    expect(reconcileFilters(rows, { ...EMPTY_FILTERS, originCountry: "GH", originCity: "lagos" }).originCity).toBe("");
    expect(reconcileFilters(rows, { ...EMPTY_FILTERS, originCountry: "NG", originCity: "lagos" }).originCity).toBe(
      "lagos",
    );
  });
});
