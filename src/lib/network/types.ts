import type { RateCard } from "@/lib/pricing/engine";

/**
 * Network model. Mirrors the Phase 3 tables (countries, regions, cities, offices,
 * routes, rate_cards) so the seed can be swapped for database reads without
 * changing callers.
 */

export type CountryCode = "NG" | "GH";

export type Country = { code: CountryCode; name: string; currency: "NGN" | "GHS" };

export type City = {
  id: string;
  name: string;
  countryCode: CountryCode;
  /** State / region name. */
  region: string;
  /** ISO 3166-2 code, e.g. NG-CR (matches the coverage map shapes). */
  regionIso: string;
  lat: number;
  lng: number;
};

export const SERVICE_TIERS = ["express", "standard", "air_express", "road", "sea"] as const;
export type ServiceTier = (typeof SERVICE_TIERS)[number];

export type TransportMode = "bike" | "van" | "air" | "road" | "sea";

export const TIER_META: Record<
  ServiceTier,
  { label: string; mode: TransportMode; description: string; volumetricDivisor: number | null }
> = {
  express: {
    label: "Express",
    mode: "van",
    description: "Priority handling on the fastest available service.",
    volumetricDivisor: 5000,
  },
  standard: {
    label: "Standard",
    mode: "road",
    description: "Reliable, economical delivery by road.",
    volumetricDivisor: 4000,
  },
  air_express: {
    label: "Air Express",
    mode: "air",
    description: "Fastest option across borders, by air.",
    volumetricDivisor: 5000,
  },
  road: {
    label: "Road Freight",
    mode: "road",
    description: "Cross-border by road, good value for heavier parcels.",
    volumetricDivisor: 4000,
  },
  sea: {
    label: "Sea Cargo",
    mode: "sea",
    description: "Lowest cost for large, heavy cargo. Priced per cubic metre.",
    volumetricDivisor: null,
  },
};

export type Route = {
  id: string;
  originCityId: string;
  destinationCityId: string;
  tier: ServiceTier;
  isActive: boolean;
  transitDaysMin: number;
  transitDaysMax: number;
  requiresCustoms: boolean;
  rateCard: RateCard;
  /** True while rates/transit times are seeded values awaiting JMS sign-off. */
  placeholder: boolean;
};

export type Office = {
  id: string;
  slug: string;
  name: string;
  kind: "head_office" | "hub" | "drop_off";
  cityId: string;
  address: string;
  lat: number;
  lng: number;
  /** null until JMS supplies hours. */
  hours: string | null;
  /** True when the coordinates are approximate (city centre). */
  approximateLocation: boolean;
};

export type Corridor = {
  id: string;
  label: string;
  /** `on_request`: JMS delivers there, but the team prices it. It cannot be booked online. */
  status: "active" | "on_request" | "coming_soon";
};
