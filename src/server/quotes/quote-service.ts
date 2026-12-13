import "server-only";

import { calculatePrice, type PriceBreakdown } from "@/lib/pricing/engine";
import { routesBetween, type NetworkSnapshot } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META, type ServiceTier } from "@/lib/network/types";
import type { QuoteRequest } from "@/lib/quotes/schema";

export type QuoteOption = {
  routeId: string;
  tier: ServiceTier;
  label: string;
  description: string;
  transitDaysMin: number;
  transitDaysMax: number;
  breakdown: PriceBreakdown;
  /** Rates are seeded placeholders awaiting JMS sign-off. */
  placeholder: boolean;
};

export type QuoteResult =
  | { ok: true; international: boolean; options: QuoteOption[] }
  | { ok: false; reason: "unserviceable" | "unknown_city" };

/**
 * Prices every active tier on the route. Unserviceable pairs return
 * `unserviceable` and are never priced (A5 rule 1).
 */
export function quoteShipment(net: NetworkSnapshot, req: QuoteRequest): QuoteResult {
  const origin = net.cities.find((c) => c.id === req.originCityId);
  const destination = net.cities.find((c) => c.id === req.destinationCityId);
  if (!origin || !destination) return { ok: false, reason: "unknown_city" };

  const routes = routesBetween(net, origin.id, destination.id);
  if (routes.length === 0) return { ok: false, reason: "unserviceable" };

  const international = origin.countryCode !== destination.countryCode;
  const parcel = { actualKg: req.weightKg, lengthCm: req.lengthCm, widthCm: req.widthCm, heightCm: req.heightCm };

  const options = routes
    .map((r) => ({
      routeId: r.id,
      tier: r.tier,
      label: TIER_META[r.tier].label,
      description: TIER_META[r.tier].description,
      transitDaysMin: r.transitDaysMin,
      transitDaysMax: r.transitDaysMax,
      breakdown: calculatePrice({ card: r.rateCard, parcels: [parcel], international }),
      placeholder: r.placeholder,
    }))
    .sort((a, b) => SERVICE_TIERS.indexOf(a.tier) - SERVICE_TIERS.indexOf(b.tier));

  return { ok: true, international, options };
}
