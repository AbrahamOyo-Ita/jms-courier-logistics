import { kgToGrams, volumetricGrams } from "@/lib/pricing/engine";
import { SERVICE_TIERS, TIER_META, type ServiceTier } from "@/lib/network/types";

/**
 * Chargeable weight for one piece (the volumetric calculator on /pricing). Uses the
 * same rounding as the pricing engine: grams, rounded up.
 */
export type ChargeableWeight = {
  actualGrams: number;
  volumetricGrams: number;
  chargeableGrams: number;
  /** Which weight the price is based on. Ties count as actual. */
  basis: "actual" | "volumetric";
};

export function chargeableWeight(input: {
  actualKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  divisor: number;
}): ChargeableWeight {
  const actual = kgToGrams(input.actualKg);
  const volumetric = volumetricGrams(input.lengthCm, input.widthCm, input.heightCm, input.divisor);
  return {
    actualGrams: actual,
    volumetricGrams: volumetric,
    chargeableGrams: Math.max(actual, volumetric),
    basis: volumetric > actual ? "volumetric" : "actual",
  };
}

export type DivisorGroup = { divisor: number; tiers: ServiceTier[]; labels: string[] };

/** Distinct volumetric divisors with the tiers that use them. Tiers priced by volume (sea) are left out. */
export function divisorGroups(meta: typeof TIER_META = TIER_META): DivisorGroup[] {
  const groups = new Map<number, DivisorGroup>();
  for (const tier of SERVICE_TIERS) {
    const d = meta[tier].volumetricDivisor;
    if (d === null) continue;
    const g = groups.get(d) ?? { divisor: d, tiers: [], labels: [] };
    g.tiers.push(tier);
    g.labels.push(meta[tier].label);
    groups.set(d, g);
  }
  return [...groups.values()].sort((a, b) => b.divisor - a.divisor);
}

/** Volume in cubic metres from centimetres (used to explain sea cargo pricing). */
export function cubicMetres(lengthCm: number, widthCm: number, heightCm: number): number {
  return (lengthCm * widthCm * heightCm) / 1_000_000;
}
