import { calculatePrice, type Parcel, type PriceBreakdown } from "@/lib/pricing/engine";
import { routesBetween, type NetworkSnapshot } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META, type ServiceTier } from "@/lib/network/types";

/**
 * Worked price examples computed by the real pricing engine from the route's own rate
 * card. Never hard-code a price on a marketing page: compute it here.
 */

export type SampleRoute = { originCityId: string; destinationCityId: string };

export type SamplePrice = {
  key: string;
  routeId: string;
  originName: string;
  destinationName: string;
  tier: ServiceTier;
  tierLabel: string;
  international: boolean;
  transitDaysMin: number;
  transitDaysMax: number;
  breakdown: PriceBreakdown;
  /** The route's rate card is a seeded placeholder awaiting JMS sign-off. */
  placeholder: boolean;
};

/** Prices `parcel` on every active tier of each sample route. Unserviceable pairs are skipped. */
export function samplePrices(net: NetworkSnapshot, samples: SampleRoute[], parcel: Parcel): SamplePrice[] {
  const city = new Map(net.cities.map((c) => [c.id, c]));
  const out: SamplePrice[] = [];
  for (const s of samples) {
    const o = city.get(s.originCityId);
    const d = city.get(s.destinationCityId);
    if (!o || !d) continue;
    const international = o.countryCode !== d.countryCode;
    const routes = routesBetween(net, o.id, d.id).sort(
      (a, b) => SERVICE_TIERS.indexOf(a.tier) - SERVICE_TIERS.indexOf(b.tier),
    );
    for (const r of routes) {
      out.push({
        key: r.id,
        routeId: r.id,
        originName: o.name,
        destinationName: d.name,
        tier: r.tier,
        tierLabel: TIER_META[r.tier].label,
        international,
        transitDaysMin: r.transitDaysMin,
        transitDaysMax: r.transitDaysMax,
        breakdown: calculatePrice({ card: r.rateCard, parcels: [parcel], international }),
        placeholder: r.placeholder,
      });
    }
  }
  return out;
}

/** One worked example for a single route and tier, or null when the route is not active. */
export function priceExample(
  net: NetworkSnapshot,
  sample: SampleRoute & { tier: ServiceTier },
  parcel: Parcel,
): SamplePrice | null {
  return samplePrices(net, [sample], parcel).find((p) => p.tier === sample.tier) ?? null;
}
