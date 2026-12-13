import { describe, expect, it } from "vitest";

import {
  PricingInputError,
  calculatePrice,
  formatKg,
  formatMoney,
  kgToGrams,
  volumetricGrams,
  type RateCard,
} from "./engine";

/** Round numbers so expected values are easy to check by hand. */
const card = (over: Partial<RateCard> = {}): RateCard => ({
  currency: "NGN",
  basis: "weight",
  baseRate: 100_000, // ₦1,000
  perUnitRate: 50_000, // ₦500 / kg
  routeRateMultiplierBps: 10_000, // ×1.0
  volumetricDivisor: 5000,
  fuelSurchargeBps: 1000, // 10%
  customsHandlingFee: 200_000, // ₦2,000
  marginBps: 2000, // 20%
  minCharge: 0,
  ...over,
});

const box = (kg: number, l = 10, w = 10, h = 10) => ({ actualKg: kg, lengthCm: l, widthCm: w, heightCm: h });
const line = (b: ReturnType<typeof calculatePrice>, code: string) => b.lines.find((l) => l.code === code)?.amount;

describe("chargeable weight", () => {
  it("uses actual weight when heavier than volumetric", () => {
    const b = calculatePrice({ card: card(), parcels: [box(2)], international: false });
    expect(b.chargeableGrams).toBe(2000);
    expect(b.volumetricGrams).toBe(200); // 1000 cm³ / 5000
  });
  it("uses volumetric weight when the box is large and light", () => {
    const b = calculatePrice({ card: card(), parcels: [box(1, 50, 40, 30)], international: false });
    expect(b.volumetricGrams).toBe(12_000); // 60,000 / 5000 = 12 kg
    expect(b.chargeableGrams).toBe(12_000);
  });
  it("road divisor 4000 gives a higher volumetric weight than air 5000", () => {
    const air = calculatePrice({ card: card(), parcels: [box(1, 50, 40, 30)], international: false });
    const road = calculatePrice({
      card: card({ volumetricDivisor: 4000 }),
      parcels: [box(1, 50, 40, 30)],
      international: false,
    });
    expect(road.chargeableGrams).toBe(15_000);
    expect(road.chargeableGrams).toBeGreaterThan(air.chargeableGrams);
  });
  it("equal actual and volumetric weight", () => {
    const b = calculatePrice({ card: card(), parcels: [box(12, 50, 40, 30)], international: false });
    expect(b.chargeableGrams).toBe(12_000);
  });
  it("rounds volumetric grams up", () => {
    expect(volumetricGrams(10.1, 10, 10, 5000)).toBe(202); // 1010 cm³ / 5 = 202 g exactly
    expect(volumetricGrams(7, 7, 7, 5000)).toBe(69); // 343 / 5 = 68.6 → 69
  });
  it("handles decimal centimetres exactly", () => {
    expect(volumetricGrams(12.5, 10, 8, 4000)).toBe(250);
  });
  it("converts kg to grams without float drift", () => {
    expect(kgToGrams(0.1 + 0.2)).toBe(300);
    expect(kgToGrams(1.0005)).toBe(1001);
    expect(kgToGrams(2.345)).toBe(2345);
  });
  it("sums multiple parcels and quantities per piece", () => {
    const b = calculatePrice({
      card: card(),
      parcels: [{ ...box(2), quantity: 3 }, box(1, 50, 40, 30)],
      international: false,
    });
    expect(b.chargeableGrams).toBe(2000 * 3 + 12_000);
    expect(b.actualGrams).toBe(7000);
  });
});

describe("formula lines", () => {
  it("domestic: base + freight, fuel, margin, no handling", () => {
    const b = calculatePrice({ card: card(), parcels: [box(2)], international: false });
    // subtotal = 1000 + 2 × 500 = ₦2,000 ; fuel 10% = ₦200 ; cost ₦2,200 ; margin 20% = ₦440
    expect(line(b, "base")).toBe(100_000);
    expect(line(b, "freight")).toBe(100_000);
    expect(b.subtotal).toBe(200_000);
    expect(line(b, "fuel")).toBe(20_000);
    expect(line(b, "customs_handling")).toBeUndefined();
    expect(b.cost).toBe(220_000);
    expect(line(b, "margin")).toBe(44_000);
    expect(b.total).toBe(264_000);
  });
  it("international adds the customs handling fee before margin", () => {
    const b = calculatePrice({ card: card(), parcels: [box(2)], international: true });
    expect(line(b, "customs_handling")).toBe(200_000);
    expect(b.cost).toBe(420_000);
    expect(b.total).toBe(504_000);
  });
  it("applies the route rate multiplier to freight only", () => {
    const b = calculatePrice({
      card: card({ routeRateMultiplierBps: 12_500 }),
      parcels: [box(2)],
      international: false,
    });
    expect(line(b, "base")).toBe(100_000);
    expect(line(b, "freight")).toBe(125_000);
  });
  it("lines always add up to the total", () => {
    for (const intl of [true, false]) {
      for (const kg of [0.1, 0.75, 3.3, 27.9, 480]) {
        const b = calculatePrice({
          card: card({ minCharge: 300_000 }),
          parcels: [box(kg, 33, 21, 17)],
          international: intl,
        });
        expect(b.lines.reduce((s, l) => s + l.amount, 0)).toBe(b.total);
      }
    }
  });
  it("all amounts are integers (minor units)", () => {
    const b = calculatePrice({
      card: card({ perUnitRate: 33_333, fuelSurchargeBps: 777, marginBps: 1234 }),
      parcels: [box(1.337)],
      international: true,
    });
    for (const l of b.lines) expect(Number.isInteger(l.amount)).toBe(true);
    expect(Number.isInteger(b.total)).toBe(true);
  });
  it("rounds half up to the nearest minor unit", () => {
    // freight = 1 g × 50,000 / 1000 = 50 ; fuel 10% of 100,050 = 10,005 ; margin 20% of 110,055 = 22,011
    const b = calculatePrice({ card: card(), parcels: [box(0.001, 1, 1, 1)], international: false });
    expect(line(b, "freight")).toBe(50);
    expect(line(b, "fuel")).toBe(10_005);
    expect(line(b, "margin")).toBe(22_011);
  });
  it("zero fuel and zero margin", () => {
    const b = calculatePrice({
      card: card({ fuelSurchargeBps: 0, marginBps: 0 }),
      parcels: [box(2)],
      international: false,
    });
    expect(b.total).toBe(200_000);
  });
});

describe("minimum charge", () => {
  it("raises small parcels to the minimum with an adjustment line", () => {
    const b = calculatePrice({ card: card({ minCharge: 500_000 }), parcels: [box(0.5)], international: false });
    expect(b.minimumApplied).toBe(true);
    expect(b.total).toBe(500_000);
    expect(line(b, "minimum_adjustment")).toBe(500_000 - (b.cost + line(b, "margin")!));
  });
  it("does not apply when the price is above the minimum", () => {
    const b = calculatePrice({ card: card({ minCharge: 100 }), parcels: [box(5)], international: false });
    expect(b.minimumApplied).toBe(false);
    expect(line(b, "minimum_adjustment")).toBeUndefined();
  });
  it("exactly at the minimum does not add an adjustment", () => {
    const b = calculatePrice({ card: card({ minCharge: 264_000 }), parcels: [box(2)], international: false });
    expect(b.minimumApplied).toBe(false);
    expect(b.total).toBe(264_000);
  });
});

describe("sea (per CBM)", () => {
  it("prices by volume and ignores the volumetric divisor", () => {
    const sea = card({
      basis: "cbm",
      perUnitRate: 10_000_000,
      volumetricDivisor: 0,
      fuelSurchargeBps: 0,
      marginBps: 0,
      customsHandlingFee: 0,
    });
    const b = calculatePrice({ card: sea, parcels: [box(500, 100, 100, 50)], international: true });
    // 0.5 m³ × ₦100,000 = ₦50,000 ; + base ₦1,000
    expect(line(b, "freight")).toBe(5_000_000);
    expect(b.total).toBe(5_100_000);
    expect(b.volumeCm3).toBe(500_000);
    expect(b.lines.find((l) => l.code === "freight")?.label).toBe("Volume charge");
  });
});

describe("large values", () => {
  it("does not lose precision on heavy freight", () => {
    const b = calculatePrice({
      card: card({ perUnitRate: 9_999_999, routeRateMultiplierBps: 30_000 }),
      parcels: [{ ...box(999.999, 300, 300, 300), quantity: 50 }],
      international: true,
    });
    expect(Number.isSafeInteger(b.total)).toBe(true);
    expect(b.lines.reduce((s, l) => s + l.amount, 0)).toBe(b.total);
  });
});

describe("input validation", () => {
  it.each([
    ["zero weight", box(0)],
    ["negative weight", box(-1)],
    ["zero length", box(1, 0)],
    ["NaN height", box(1, 10, 10, Number.NaN)],
    ["infinite width", box(1, 10, Infinity, 10)],
  ])("rejects %s", (_n, p) => {
    expect(() => calculatePrice({ card: card(), parcels: [p], international: false })).toThrow(PricingInputError);
  });
  it("rejects empty parcel lists and bad quantities", () => {
    expect(() => calculatePrice({ card: card(), parcels: [], international: false })).toThrow(PricingInputError);
    expect(() =>
      calculatePrice({ card: card(), parcels: [{ ...box(1), quantity: 0 }], international: false }),
    ).toThrow();
    expect(() =>
      calculatePrice({ card: card(), parcels: [{ ...box(1), quantity: 1.5 }], international: false }),
    ).toThrow();
  });
  it("rejects fractional money and a zero multiplier", () => {
    expect(() => calculatePrice({ card: card({ baseRate: 10.5 }), parcels: [box(1)], international: false })).toThrow();
    expect(() => calculatePrice({ card: card({ minCharge: -1 }), parcels: [box(1)], international: false })).toThrow();
    expect(() =>
      calculatePrice({ card: card({ routeRateMultiplierBps: 0 }), parcels: [box(1)], international: false }),
    ).toThrow();
    expect(() =>
      calculatePrice({ card: card({ volumetricDivisor: 0 }), parcels: [box(1)], international: false }),
    ).toThrow();
  });
});

describe("formatting", () => {
  it("formats naira and cedi from minor units", () => {
    expect(formatMoney(264_000, "NGN")).toMatch(/2,640\.00/);
    expect(formatMoney(264_000, "NGN")).toContain("₦");
    expect(formatMoney(30_000, "GHS")).toMatch(/300\.00/);
    expect(formatMoney(264_050, "NGN", { compact: true })).toMatch(/2,641/);
  });
  it("formats kilograms", () => {
    expect(formatKg(12_000)).toBe("12 kg");
    expect(formatKg(2345)).toBe("2.35 kg");
  });
});
