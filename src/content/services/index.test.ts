import { describe, expect, it } from "vitest";

import { SERVICE_PAGES } from "@/lib/marketing/site-map";
import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";
import { priceExample } from "@/lib/services/sample-prices";

import { TRANSPORT_STEPS } from "@/content/transport/marketing";

import { getService, listServices, SERVICE_SLUGS, SERVICES } from "./index";

const net = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };

describe("service content", () => {
  it("covers every service page in the site map, in order", () => {
    // Passenger transport has its own page (/services/passenger-transport), not shipment content.
    expect(listServices().map((s) => `/services/${s.slug}`)).toEqual(
      SERVICE_PAGES.map((p) => p.href).filter((h) => h !== "/services/passenger-transport"),
    );
    expect(Object.keys(SERVICES).sort()).toEqual([...SERVICE_SLUGS].sort());
  });

  it("returns null for unknown slugs", () => {
    expect(getService("teleport")).toBeNull();
    expect(getService("air-express")?.name).toBe("Air Express");
  });

  it("links related services that exist and never itself", () => {
    for (const s of listServices()) {
      for (const r of s.related) {
        expect(getService(r)).not.toBeNull();
        expect(r).not.toBe(s.slug);
      }
    }
  });

  it("every worked pricing example matches an active route", () => {
    for (const s of listServices()) {
      const ex = s.pricing.example;
      if (!ex) {
        expect(s.pricing.pendingFees?.length ?? 0).toBeGreaterThan(0);
        continue;
      }
      expect(priceExample(net, ex, ex.parcel), s.slug).not.toBeNull();
    }
  });

  it("services without routes explain what is coming", () => {
    for (const s of listServices()) {
      if (s.network.scope.kind === "none") expect(s.network.comingSoon).toBeDefined();
    }
  });

  it("the upright label on each step fits its card", () => {
    const steps = [...listServices().flatMap((s) => s.steps), ...TRANSPORT_STEPS];
    expect(steps.filter((s) => s.where.length > 14).map((s) => s.where)).toEqual([]);
  });

  it("copy avoids em dashes", () => {
    expect(JSON.stringify(SERVICES)).not.toContain("—");
  });
});
