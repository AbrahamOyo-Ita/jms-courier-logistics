import type { RateCard } from "@/lib/pricing/engine";

import type { City, Corridor, Country, Office, Route, ServiceTier } from "./types";

/**
 * Launch network seed (BUILD_PROMPT Phase 3 "Seed launch data").
 * Cities, routes and the head-office address are from the brief. ALL rates and
 * transit windows are [PLACEHOLDER] values for JMS to replace (PART C items 4–5).
 * Phase 3 moves this into Postgres; callers use src/server/network.
 */

export const COUNTRIES: Country[] = [
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "GH", name: "Ghana", currency: "GHS" },
];

/** City-centre coordinates (public geography, used for map pins and distance bands). */
export const CITIES: City[] = [
  {
    id: "calabar",
    name: "Calabar",
    countryCode: "NG",
    region: "Cross River",
    regionIso: "NG-CR",
    lat: 4.9757,
    lng: 8.3417,
  },
  { id: "uyo", name: "Uyo", countryCode: "NG", region: "Akwa Ibom", regionIso: "NG-AK", lat: 5.0377, lng: 7.9128 },
  { id: "lagos", name: "Lagos", countryCode: "NG", region: "Lagos", regionIso: "NG-LA", lat: 6.5244, lng: 3.3792 },
  {
    id: "abuja",
    name: "Abuja",
    countryCode: "NG",
    region: "Federal Capital Territory",
    regionIso: "NG-FC",
    lat: 9.0765,
    lng: 7.3986,
  },
  {
    id: "port-harcourt",
    name: "Port Harcourt",
    countryCode: "NG",
    region: "Rivers",
    regionIso: "NG-RI",
    lat: 4.8156,
    lng: 7.0498,
  },
  { id: "enugu", name: "Enugu", countryCode: "NG", region: "Enugu", regionIso: "NG-EN", lat: 6.4584, lng: 7.5464 },
  { id: "kano", name: "Kano", countryCode: "NG", region: "Kano", regionIso: "NG-KN", lat: 12.0022, lng: 8.592 },
  { id: "ibadan", name: "Ibadan", countryCode: "NG", region: "Oyo", regionIso: "NG-OY", lat: 7.3775, lng: 3.947 },
  {
    id: "accra",
    name: "Accra",
    countryCode: "GH",
    region: "Greater Accra",
    regionIso: "GH-AA",
    lat: 5.6037,
    lng: -0.187,
  },
  { id: "kumasi", name: "Kumasi", countryCode: "GH", region: "Ashanti", regionIso: "GH-AH", lat: 6.6885, lng: -1.6244 },
];

export const OFFICES: Office[] = [
  {
    id: "calabar-head-office",
    slug: "calabar",
    name: "JMS Head Office, Calabar",
    kind: "head_office",
    cityId: "calabar",
    address: "5 Akim Road, Calabar, Cross River State, Nigeria",
    // [PLACEHOLDER] city-centre coordinates until the exact location is confirmed.
    lat: 4.9757,
    lng: 8.3417,
    hours: null,
    approximateLocation: true,
  },
];

export const CORRIDORS: Corridor[] = [
  { id: "ng-gh", label: "Nigeria ↔ Ghana", status: "active" },
  { id: "uk", label: "United Kingdom", status: "coming_soon", bearing: "north" },
  { id: "uae", label: "United Arab Emirates", status: "coming_soon", bearing: "east" },
  { id: "za", label: "South Africa", status: "coming_soon", bearing: "south" },
];

/* ------------------------------- Placeholder rate cards ------------------------------- */

const naira = (n: number) => n * 100; // to kobo
const cedi = (n: number) => n * 100; // to pesewas

function card(partial: Omit<RateCard, "routeRateMultiplierBps"> & { routeRateMultiplierBps?: number }): RateCard {
  return { routeRateMultiplierBps: 10_000, ...partial };
}

const LOCAL: Record<"express" | "standard", RateCard> = {
  express: card({
    currency: "NGN",
    basis: "weight",
    baseRate: naira(1500),
    perUnitRate: naira(200),
    volumetricDivisor: 5000,
    fuelSurchargeBps: 500,
    customsHandlingFee: 0,
    marginBps: 1500,
    minCharge: naira(2000),
  }),
  standard: card({
    currency: "NGN",
    basis: "weight",
    baseRate: naira(1000),
    perUnitRate: naira(150),
    volumetricDivisor: 4000,
    fuelSurchargeBps: 500,
    customsHandlingFee: 0,
    marginBps: 1500,
    minCharge: naira(1500),
  }),
};

const DOMESTIC: Record<"express" | "standard", RateCard> = {
  express: card({
    currency: "NGN",
    basis: "weight",
    baseRate: naira(3500),
    perUnitRate: naira(800),
    volumetricDivisor: 5000,
    fuelSurchargeBps: 700,
    customsHandlingFee: 0,
    marginBps: 2000,
    minCharge: naira(5000),
  }),
  standard: card({
    currency: "NGN",
    basis: "weight",
    baseRate: naira(2500),
    perUnitRate: naira(450),
    volumetricDivisor: 4000,
    fuelSurchargeBps: 700,
    customsHandlingFee: 0,
    marginBps: 2000,
    minCharge: naira(3500),
  }),
};

const LOS_ACC: Record<"air_express" | "road", RateCard> = {
  air_express: card({
    currency: "NGN",
    basis: "weight",
    baseRate: naira(25000),
    perUnitRate: naira(9000),
    volumetricDivisor: 5000,
    fuelSurchargeBps: 1200,
    customsHandlingFee: naira(7500),
    marginBps: 2000,
    minCharge: naira(30000),
  }),
  road: card({
    currency: "NGN",
    basis: "weight",
    baseRate: naira(15000),
    perUnitRate: naira(3500),
    volumetricDivisor: 4000,
    fuelSurchargeBps: 1000,
    customsHandlingFee: naira(5000),
    marginBps: 2000,
    minCharge: naira(20000),
  }),
};

const ACC_LOS: Record<"air_express" | "road", RateCard> = {
  air_express: card({
    currency: "GHS",
    basis: "weight",
    baseRate: cedi(250),
    perUnitRate: cedi(90),
    volumetricDivisor: 5000,
    fuelSurchargeBps: 1200,
    customsHandlingFee: cedi(75),
    marginBps: 2000,
    minCharge: cedi(300),
  }),
  road: card({
    currency: "GHS",
    basis: "weight",
    baseRate: cedi(150),
    perUnitRate: cedi(35),
    volumetricDivisor: 4000,
    fuelSurchargeBps: 1000,
    customsHandlingFee: cedi(50),
    marginBps: 2000,
    minCharge: cedi(200),
  }),
};

/** Great-circle distance in km, used only to band domestic route multipliers. */
export function distanceKm(a: City, b: City): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** [PLACEHOLDER] distance bands → route_rate_multiplier. */
function domesticMultiplierBps(km: number): number {
  if (km < 300) return 10_000;
  if (km < 700) return 12_000;
  return 14_000;
}

function route(
  origin: string,
  destination: string,
  tier: ServiceTier,
  rateCard: RateCard,
  transit: [number, number],
  requiresCustoms = false,
): Route {
  return {
    id: `${origin}__${destination}__${tier}`,
    originCityId: origin,
    destinationCityId: destination,
    tier,
    isActive: true,
    transitDaysMin: transit[0],
    transitDaysMax: transit[1],
    requiresCustoms,
    rateCard,
    placeholder: true,
  };
}

function buildRoutes(): Route[] {
  const routes: Route[] = [];
  // Calabar local.
  routes.push(route("calabar", "calabar", "express", LOCAL.express, [0, 1]));
  routes.push(route("calabar", "calabar", "standard", LOCAL.standard, [1, 2]));

  // Nigeria domestic between seeded cities.
  const ng = CITIES.filter((c) => c.countryCode === "NG");
  for (const o of ng) {
    for (const d of ng) {
      if (o.id === d.id) continue;
      const mult = domesticMultiplierBps(distanceKm(o, d));
      routes.push(route(o.id, d.id, "express", { ...DOMESTIC.express, routeRateMultiplierBps: mult }, [1, 2]));
      routes.push(route(o.id, d.id, "standard", { ...DOMESTIC.standard, routeRateMultiplierBps: mult }, [2, 5]));
    }
  }

  // Lagos ↔ Accra by air and road.
  routes.push(route("lagos", "accra", "air_express", LOS_ACC.air_express, [1, 3], true));
  routes.push(route("lagos", "accra", "road", LOS_ACC.road, [3, 6], true));
  routes.push(route("accra", "lagos", "air_express", ACC_LOS.air_express, [1, 3], true));
  routes.push(route("accra", "lagos", "road", ACC_LOS.road, [3, 6], true));
  return routes;
}

export const ROUTES: Route[] = buildRoutes();
