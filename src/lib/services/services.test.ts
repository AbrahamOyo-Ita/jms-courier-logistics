import { describe, expect, it } from "vitest";

import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";
import { TIER_META } from "@/lib/network/types";
import type { NetworkSnapshot } from "@/lib/network/serviceability";

import { routesForScope, tiersIn, transitRows } from "./network-scope";
import { priceExample, samplePrices } from "./sample-prices";
import { loginHrefForQuote, parseShipParams, shipPathForQuote } from "./ship-params";
import { chargeableWeight, cubicMetres, divisorGroups } from "./volumetric";

const net: NetworkSnapshot = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };

describe("routesForScope", () => {
  it("same_city returns only routes inside one city", () => {
    const r = routesForScope(net, { kind: "same_city" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.originCityId === x.destinationCityId)).toBe(true);
  });

  it("domestic NG excludes same-city and cross-border routes", () => {
    const r = routesForScope(net, { kind: "domestic", country: "NG" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.some((x) => x.originCityId === x.destinationCityId)).toBe(false);
    expect(r.some((x) => x.destinationCityId === "accra" || x.originCityId === "accra")).toBe(false);
  });

  it("tiers filters by tier and returns nothing for an unlaunched tier", () => {
    const air = routesForScope(net, { kind: "tiers", tiers: ["air_express"] });
    expect(air.length).toBeGreaterThan(0);
    expect(air.every((x) => x.tier === "air_express")).toBe(true);
    expect(routesForScope(net, { kind: "tiers", tiers: ["sea"] })).toEqual([]);
    expect(routesForScope(net, { kind: "none" })).toEqual([]);
  });

  it("ignores inactive routes", () => {
    const inactive = { ...net, routes: ROUTES.map((r) => ({ ...r, isActive: false })) };
    expect(routesForScope(inactive, { kind: "same_city" })).toEqual([]);
  });
});

describe("transitRows", () => {
  it("lists small networks one city pair per row with the route's own windows", () => {
    const routes = routesForScope(net, { kind: "tiers", tiers: ["road"] });
    const rows = transitRows(net, routes);
    expect(rows.map((r) => r.label)).toEqual(["Accra → Lagos", "Lagos → Accra"]);
    const lagosAccra = ROUTES.find((r) => r.id === "lagos__accra__road")!;
    expect(rows[1]!.cells).toEqual([
      { tier: "road", min: lagosAccra.transitDaysMin, max: lagosAccra.transitDaysMax, placeholder: true },
    ]);
    expect(rows[1]!.requiresCustoms).toBe(true);
  });

  it("labels same-city rows", () => {
    const rows = transitRows(net, routesForScope(net, { kind: "same_city" }));
    expect(rows[0]!.label).toBe("Within Calabar");
    expect(rows[0]!.cells.map((c) => c.tier)).toEqual(["express", "standard"]);
  });

  it("groups large networks by origin with min–max per tier", () => {
    const routes = routesForScope(net, { kind: "domestic", country: "NG" });
    const rows = transitRows(net, routes);
    const ng = CITIES.filter((c) => c.countryCode === "NG");
    expect(rows).toHaveLength(ng.length);
    const lagos = rows.find((r) => r.key === "lagos")!;
    expect(lagos.label).toBe("From Lagos");
    expect(lagos.destinations).toHaveLength(ng.length - 1);
    const fromLagosStd = routes.filter((r) => r.originCityId === "lagos" && r.tier === "standard");
    const std = lagos.cells.find((c) => c.tier === "standard")!;
    expect(std.min).toBe(Math.min(...fromLagosStd.map((r) => r.transitDaysMin)));
    expect(std.max).toBe(Math.max(...fromLagosStd.map((r) => r.transitDaysMax)));
  });

  it("tiersIn keeps canonical order", () => {
    expect(tiersIn(routesForScope(net, { kind: "domestic", country: "NG" }))).toEqual(["express", "standard"]);
  });
});

describe("samplePrices", () => {
  const parcel = { actualKg: 2, lengthCm: 30, widthCm: 20, heightCm: 15 };

  it("prices every active tier on a route with the engine and flags placeholder rates", () => {
    const rows = samplePrices(net, [{ originCityId: "lagos", destinationCityId: "accra" }], parcel);
    expect(rows.map((r) => r.tier)).toEqual(["air_express", "road"]);
    expect(rows.every((r) => r.international && r.placeholder)).toBe(true);
    expect(rows[0]!.breakdown.lines.some((l) => l.code === "customs_handling")).toBe(true);
    expect(Number.isInteger(rows[0]!.breakdown.total)).toBe(true);
  });

  it("skips unknown or unserviceable pairs", () => {
    expect(samplePrices(net, [{ originCityId: "accra", destinationCityId: "kano" }], parcel)).toEqual([]);
    expect(samplePrices(net, [{ originCityId: "nowhere", destinationCityId: "lagos" }], parcel)).toEqual([]);
  });

  it("priceExample picks the requested tier or null", () => {
    expect(
      priceExample(net, { originCityId: "calabar", destinationCityId: "calabar", tier: "express" }, parcel)?.tier,
    ).toBe("express");
    expect(priceExample(net, { originCityId: "lagos", destinationCityId: "accra", tier: "sea" }, parcel)).toBeNull();
  });
});

describe("chargeableWeight", () => {
  it("uses volumetric weight when the box is light for its size", () => {
    // 50 × 40 × 30 = 60 000 cm³ / 5000 = 12 kg
    const r = chargeableWeight({ actualKg: 3, lengthCm: 50, widthCm: 40, heightCm: 30, divisor: 5000 });
    expect(r).toEqual({ actualGrams: 3000, volumetricGrams: 12000, chargeableGrams: 12000, basis: "volumetric" });
  });

  it("uses actual weight when heavier, and treats ties as actual", () => {
    expect(chargeableWeight({ actualKg: 20, lengthCm: 50, widthCm: 40, heightCm: 30, divisor: 4000 }).basis).toBe(
      "actual",
    );
    expect(chargeableWeight({ actualKg: 12, lengthCm: 50, widthCm: 40, heightCm: 30, divisor: 5000 }).basis).toBe(
      "actual",
    );
  });

  it("groups tiers by their real divisors and leaves out volume-priced sea", () => {
    const groups = divisorGroups();
    expect(groups.map((g) => g.divisor)).toEqual([5000, 4000]);
    expect(groups.flatMap((g) => g.tiers)).not.toContain("sea");
    for (const g of groups) for (const t of g.tiers) expect(TIER_META[t].volumetricDivisor).toBe(g.divisor);
  });

  it("cubicMetres converts cm³ to m³", () => {
    expect(cubicMetres(100, 100, 100)).toBe(1);
    expect(cubicMetres(120, 80, 50)).toBeCloseTo(0.48);
  });
});

describe("ship params", () => {
  const qs = "from=lagos&to=accra&tier=road&w=2&l=30&wd=20&h=15&type=parcel";

  it("parses the QuickQuote 'Book this' URL", () => {
    const q = parseShipParams(new URLSearchParams(qs));
    expect(q).toEqual({
      request: {
        originCityId: "lagos",
        destinationCityId: "accra",
        weightKg: 2,
        lengthCm: 30,
        widthCm: 20,
        heightCm: 15,
        parcelType: "parcel",
      },
      tier: "road",
    });
  });

  it("returns null for missing or invalid values and ignores an unknown tier", () => {
    expect(parseShipParams(new URLSearchParams(""))).toBeNull();
    expect(parseShipParams(new URLSearchParams(qs.replace("w=2", "w=-1")))).toBeNull();
    expect(parseShipParams(new URLSearchParams(qs.replace("tier=road", "tier=rocket")))?.tier).toBeNull();
  });

  it("round-trips through shipPathForQuote and builds an encoded login link", () => {
    const q = parseShipParams(new URLSearchParams(qs))!;
    const path = shipPathForQuote(q);
    expect(parseShipParams(new URL(path, "http://x").searchParams)).toEqual(q);
    const login = new URL(loginHrefForQuote(q), "http://x");
    expect(login.pathname).toBe("/login");
    expect(login.searchParams.get("next")).toBe(path);
    expect(loginHrefForQuote(null)).toBe("/login?next=%2Fship");
  });
});
