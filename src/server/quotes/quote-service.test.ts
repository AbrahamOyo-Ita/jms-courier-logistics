import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";
import { quoteRequestSchema } from "@/lib/quotes/schema";
import { quoteShipment } from "./quote-service";

const net = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
const req = (over: Record<string, unknown> = {}) =>
  quoteRequestSchema.parse({
    originCityId: "calabar",
    destinationCityId: "lagos",
    weightKg: 2,
    lengthCm: 30,
    widthCm: 20,
    heightCm: 15,
    parcelType: "parcel",
    ...over,
  });

describe("quoteShipment", () => {
  it("prices every active tier on a domestic route", () => {
    const r = quoteShipment(net, req());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.international).toBe(false);
    expect(r.options.map((o) => o.tier)).toEqual(["express", "standard"]);
    expect(r.options.every((o) => o.breakdown.currency === "NGN" && o.breakdown.total > 0)).toBe(true);
    expect(r.options.every((o) => o.placeholder)).toBe(true);
  });
  it("international quotes include customs handling", () => {
    const r = quoteShipment(net, req({ originCityId: "lagos", destinationCityId: "accra" }));
    expect(r.ok && r.international).toBe(true);
    if (!r.ok) return;
    expect(r.options.map((o) => o.tier)).toEqual(["air_express", "road"]);
    expect(r.options[0]!.breakdown.lines.some((l) => l.code === "customs_handling")).toBe(true);
  });
  it("Accra-origin quotes are in cedi", () => {
    const r = quoteShipment(net, req({ originCityId: "accra", destinationCityId: "lagos" }));
    expect(r.ok && r.options[0]!.breakdown.currency).toBe("GHS");
  });
  it("never prices an unserviceable pair", () => {
    expect(quoteShipment(net, req({ originCityId: "calabar", destinationCityId: "accra" }))).toEqual({
      ok: false,
      reason: "unserviceable",
    });
    expect(quoteShipment(net, req({ originCityId: "atlantis" }))).toEqual({ ok: false, reason: "unknown_city" });
  });
  it("express costs more than standard for the same parcel", () => {
    const r = quoteShipment(net, req());
    if (!r.ok) throw new Error("expected ok");
    const [express, standard] = r.options;
    expect(express!.breakdown.total).toBeGreaterThan(standard!.breakdown.total);
  });
});

describe("quoteRequestSchema", () => {
  it("coerces numeric strings from form inputs", () => {
    expect(req({ weightKg: "2.5" }).weightKg).toBe(2.5);
  });
  it("rejects zero, negative and oversized measurements", () => {
    expect(quoteRequestSchema.safeParse({ ...req(), weightKg: 0 }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...req(), lengthCm: -3 }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...req(), heightCm: 301 }).success).toBe(false);
  });
  it("rejects unknown fields and parcel types", () => {
    expect(quoteRequestSchema.safeParse({ ...req(), price: 1 }).success).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...req(), parcelType: "livestock" }).success).toBe(false);
  });
});
