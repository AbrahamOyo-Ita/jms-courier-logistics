import { describe, expect, it } from "vitest";

import { fromRateForm, toRateForm } from "./rate-form";
import type { RateCard } from "./engine";

const card: RateCard = {
  currency: "NGN",
  basis: "weight",
  baseRate: 150_050,
  perUnitRate: 45_000,
  minCharge: 200_000,
  customsHandlingFee: 0,
  routeRateMultiplierBps: 11_550,
  volumetricDivisor: 5000,
  fuelSurchargeBps: 750,
  marginBps: 1205,
};

describe("rate form", () => {
  it("shows naira and percentages, and gives back exactly the same card", () => {
    const form = toRateForm(card);
    expect(form).toMatchObject({
      baseRate: "1500.50",
      perUnitRate: "450",
      routePercent: "115.5",
      servicePercent: "12.05",
    });
    expect(fromRateForm(form, "NGN")).toEqual(card);
  });

  it("is not a card while a field is empty, negative or too precise", () => {
    const form = toRateForm(card);
    expect(fromRateForm({ ...form, baseRate: "" }, "NGN")).toBeNull();
    expect(fromRateForm({ ...form, perUnitRate: "-4" }, "NGN")).toBeNull();
    expect(fromRateForm({ ...form, fuelPercent: "7.505" }, "NGN")).toBeNull();
    expect(fromRateForm({ ...form, volumetricDivisor: "0" }, "NGN")).toBeNull();
    expect(fromRateForm({ ...form, routePercent: "0" }, "NGN")).toBeNull();
  });
});
