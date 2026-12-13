/**
 * JMS pricing engine (BUILD_PROMPT Phase 3). Pure and deterministic.
 *
 *   chargeable_kg = max(actual_kg, (L × W × H) / volumetric_divisor)
 *   subtotal      = base_rate + (chargeable_kg × per_kg_rate × route_rate_multiplier)
 *   fuel          = subtotal × fuel_surcharge_pct
 *   handling      = customs_handling_fee (international only)
 *   cost          = subtotal + fuel + handling
 *   total         = max(min_charge, cost × (1 + margin_pct))
 *
 * Money is integer minor units (kobo, pesewas) per A5 rule 6. Percentages and the
 * route multiplier are integer basis points (1% = 100 bps, ×1.25 = 12_500 bps).
 * Weights are integer grams internally; intermediate products use BigInt so large
 * freight never loses precision. Each line rounds half-up to the nearest minor unit.
 */

export type Currency = "NGN" | "GHS";

export type RateCard = {
  currency: Currency;
  /** "weight": priced per chargeable kg. "cbm": priced per cubic metre (sea). */
  basis: "weight" | "cbm";
  baseRate: number;
  /** Per chargeable kg (basis "weight") or per CBM (basis "cbm"), minor units. */
  perUnitRate: number;
  routeRateMultiplierBps: number;
  /** cm³ per kg, e.g. 5000 for air. Ignored for "cbm". */
  volumetricDivisor: number;
  fuelSurchargeBps: number;
  customsHandlingFee: number;
  marginBps: number;
  minCharge: number;
};

export type Parcel = {
  actualKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  /** Identical pieces. Default 1. */
  quantity?: number;
};

export type PriceLine = {
  code: "base" | "freight" | "fuel" | "customs_handling" | "margin" | "minimum_adjustment";
  label: string;
  amount: number;
};

export type PriceBreakdown = {
  currency: Currency;
  /** Sum of max(actual, volumetric) per piece, in grams. */
  chargeableGrams: number;
  actualGrams: number;
  volumetricGrams: number;
  /** Total volume in cm³ (used for sea). */
  volumeCm3: number;
  lines: PriceLine[];
  subtotal: number;
  cost: number;
  total: number;
  minimumApplied: boolean;
};

export class PricingInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingInputError";
  }
}

const BPS = 10_000n;

/** Half-up integer division for non-negative BigInts. */
function divRound(n: bigint, d: bigint): bigint {
  return (n * 2n + d) / (2n * d);
}

function assertInt(name: string, v: number, min = 0) {
  if (!Number.isSafeInteger(v) || v < min) throw new PricingInputError(`${name} must be an integer ≥ ${min}`);
}

function assertPositive(name: string, v: number) {
  if (!Number.isFinite(v) || v <= 0) throw new PricingInputError(`${name} must be greater than 0`);
}

export function validateRateCard(card: RateCard) {
  for (const k of [
    "baseRate",
    "perUnitRate",
    "fuelSurchargeBps",
    "customsHandlingFee",
    "marginBps",
    "minCharge",
  ] as const) {
    assertInt(k, card[k]);
  }
  assertInt("routeRateMultiplierBps", card.routeRateMultiplierBps, 1);
  if (card.basis === "weight") assertInt("volumetricDivisor", card.volumetricDivisor, 1);
}

/** Grams for a weight in kg, rounded up to the next gram. */
export function kgToGrams(kg: number): number {
  return Math.ceil(Math.round(kg * 1_000_000) / 1000);
}

/** Volumetric weight in grams for one piece, rounded up to the next gram. */
export function volumetricGrams(l: number, w: number, h: number, divisor: number): number {
  // Dimensions in millimetres keep one decimal place of cm exact: mm³ = cm³ × 1000.
  // grams = (cm³ / divisor) kg × 1000 = mm³ / divisor, rounded up.
  const mm3 = BigInt(Math.round(l * 10)) * BigInt(Math.round(w * 10)) * BigInt(Math.round(h * 10));
  const d = BigInt(divisor);
  return Number((mm3 + d - 1n) / d);
}

export function calculatePrice(input: { card: RateCard; parcels: Parcel[]; international: boolean }): PriceBreakdown {
  const { card, parcels, international } = input;
  validateRateCard(card);
  if (parcels.length === 0) throw new PricingInputError("At least one parcel is required");

  let actual = 0;
  let volumetric = 0;
  let chargeable = 0;
  let volumeCm3 = 0;
  for (const [i, p] of parcels.entries()) {
    assertPositive(`parcels[${i}].actualKg`, p.actualKg);
    assertPositive(`parcels[${i}].lengthCm`, p.lengthCm);
    assertPositive(`parcels[${i}].widthCm`, p.widthCm);
    assertPositive(`parcels[${i}].heightCm`, p.heightCm);
    const qty = p.quantity ?? 1;
    assertInt(`parcels[${i}].quantity`, qty, 1);

    const a = kgToGrams(p.actualKg);
    const v = card.basis === "weight" ? volumetricGrams(p.lengthCm, p.widthCm, p.heightCm, card.volumetricDivisor) : 0;
    actual += a * qty;
    volumetric += v * qty;
    chargeable += Math.max(a, v) * qty;
    volumeCm3 += p.lengthCm * p.widthCm * p.heightCm * qty;
  }

  const mult = BigInt(card.routeRateMultiplierBps);
  let freight: bigint;
  if (card.basis === "weight") {
    // grams × per-kg × mult / (1000 × 10000)
    freight = divRound(BigInt(chargeable) * BigInt(card.perUnitRate) * mult, 1000n * BPS);
  } else {
    // cm³ × per-CBM × mult / (1_000_000 × 10000)
    const vol = BigInt(Math.round(volumeCm3));
    freight = divRound(vol * BigInt(card.perUnitRate) * mult, 1_000_000n * BPS);
  }

  const base = BigInt(card.baseRate);
  const subtotal = base + freight;
  const fuel = divRound(subtotal * BigInt(card.fuelSurchargeBps), BPS);
  const handling = international ? BigInt(card.customsHandlingFee) : 0n;
  const cost = subtotal + fuel + handling;
  const margin = divRound(cost * BigInt(card.marginBps), BPS);
  const beforeMin = cost + margin;
  const min = BigInt(card.minCharge);
  const minimumApplied = beforeMin < min;
  const total = minimumApplied ? min : beforeMin;

  const lines: PriceLine[] = [
    { code: "base", label: "Base rate", amount: Number(base) },
    {
      code: "freight",
      label: card.basis === "weight" ? "Weight charge" : "Volume charge",
      amount: Number(freight),
    },
    { code: "fuel", label: "Fuel surcharge", amount: Number(fuel) },
  ];
  if (international) lines.push({ code: "customs_handling", label: "Customs & handling", amount: Number(handling) });
  lines.push({ code: "margin", label: "Service fee", amount: Number(margin) });
  if (minimumApplied) {
    lines.push({ code: "minimum_adjustment", label: "Minimum charge adjustment", amount: Number(min - beforeMin) });
  }

  return {
    currency: card.currency,
    chargeableGrams: chargeable,
    actualGrams: actual,
    volumetricGrams: volumetric,
    volumeCm3,
    lines,
    subtotal: Number(subtotal),
    cost: Number(cost),
    total: Number(total),
    minimumApplied,
  };
}

/* ------------------------------------ Formatting ----------------------------------- */

const MINOR_PER_MAJOR: Record<Currency, number> = { NGN: 100, GHS: 100 };

export function formatMoney(minor: number, currency: Currency, opts: { compact?: boolean } = {}): string {
  return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-GH", {
    style: "currency",
    currency,
    minimumFractionDigits: opts.compact ? 0 : 2,
    maximumFractionDigits: opts.compact ? 0 : 2,
  }).format(minor / MINOR_PER_MAJOR[currency]);
}

export function formatKg(grams: number): string {
  const kg = grams / 1000;
  return `${kg.toLocaleString("en-NG", { maximumFractionDigits: 2 })} kg`;
}
