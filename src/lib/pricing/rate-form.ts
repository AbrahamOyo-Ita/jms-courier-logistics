import type { RateCard } from "./engine";

/** A rate card as staff type it: major units and percentages. Stored as minor units and basis points. */
export type RateForm = {
  basis: "weight" | "cbm";
  baseRate: string;
  perUnitRate: string;
  minCharge: string;
  customsHandlingFee: string;
  /** Share of the per-kilo rate this route pays: 100 is the plain rate. */
  routePercent: string;
  fuelPercent: string;
  servicePercent: string;
  volumetricDivisor: string;
};

const major = (minor: number) => (minor / 100).toFixed(2).replace(/\.00$/, "");
const percent = (bps: number) => String(bps / 100);

export const toRateForm = (c: Omit<RateCard, "currency">): RateForm => ({
  basis: c.basis,
  baseRate: major(c.baseRate),
  perUnitRate: major(c.perUnitRate),
  minCharge: major(c.minCharge),
  customsHandlingFee: major(c.customsHandlingFee),
  routePercent: percent(c.routeRateMultiplierBps),
  fuelPercent: percent(c.fuelSurchargeBps),
  servicePercent: percent(c.marginBps),
  volumetricDivisor: String(c.volumetricDivisor),
});

/** Digits moved, not multiplied: "7.5" becomes 750 exactly. */
function hundredths(text: string): number | null {
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

/** The card a form describes, or null while a field is empty or not a number. */
export function fromRateForm(f: RateForm, currency: RateCard["currency"]): RateCard | null {
  const divisor = /^\d+$/.test(f.volumetricDivisor.trim()) ? Number(f.volumetricDivisor) : 0;
  const values = {
    baseRate: hundredths(f.baseRate),
    perUnitRate: hundredths(f.perUnitRate),
    minCharge: hundredths(f.minCharge),
    customsHandlingFee: hundredths(f.customsHandlingFee),
    routeRateMultiplierBps: hundredths(f.routePercent),
    fuelSurchargeBps: hundredths(f.fuelPercent),
    marginBps: hundredths(f.servicePercent),
  };
  if (divisor < 1 || !values.routeRateMultiplierBps || Object.values(values).some((v) => v === null)) return null;
  return { ...(values as Record<keyof typeof values, number>), currency, basis: f.basis, volumetricDivisor: divisor };
}
