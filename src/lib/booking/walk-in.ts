import type { CountryCode } from "libphonenumber-js/min";
import { z } from "zod";

import type { AccountBooking } from "@/lib/merchant/booking-schema";
import type { ServiceTier } from "@/lib/network/types";
import { COUNTER_METHODS, COUNTER_METHOD_META, MAX_RECEIPT, MIN_RECEIPT } from "@/lib/payments/counter";
import { parsePhone } from "@/lib/phone";

/**
 * A booking staff make for a customer at the counter (/admin/labels). The form and the server
 * read it with the same schema. It becomes an ordinary booking: same limits, same price rules.
 */
export type WalkInCity = { id: string; name: string; countryCode: string };

const typedNumber = (label: string, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v.replace(/,/g, ""))) : v),
    z
      .number({ error: `Enter ${label}` })
      .positive(`Enter ${label}`)
      .max(max, `Check ${label}`),
  );
const pieces = z.preprocess(
  (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v)) : v),
  z
    .number({ error: "Enter the number of pieces" })
    .int("Enter a whole number")
    .min(1, "At least 1 piece")
    .max(1000, "1,000 pieces at most"),
);
/** An amount as people type it ("45,000.50"), in kobo or pesewas. */
const amount = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v;
    const typed = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(v.replace(/[,\s]/g, ""));
    return typed ? Number(typed[1]) * 100 + Number((typed[2] ?? "").padEnd(2, "0")) : undefined;
  },
  z.number({ error: "Enter what it is worth" }).int().min(0).max(1_000_000_000_000, "Check the value"),
);

const measured = z.object({
  pieces,
  weightKg: typedNumber("the weight", 1000),
  lengthCm: typedNumber("the length", 300),
  widthCm: typedNumber("the width", 300),
  heightCm: typedNumber("the height", 300),
});
const parcel = measured.extend({
  contents: z.string().trim().min(3, "Say what is inside").max(500, "Keep this under 500 characters"),
  value: amount,
});

/** Enough for a price: staff can quote before they have the names. */
export const walkInQuoteSchema = z.object({
  fromCityId: z.string().min(1).max(80),
  toCityId: z.string().min(1).max(80),
  parcels: z
    .array(measured.extend({ contents: z.string().trim().max(500).catch(""), value: amount.catch(0) }))
    .min(1)
    .max(20),
});
export type WalkInQuote = z.output<typeof walkInQuoteSchema>;

/** `cities` gives each phone number its country, so "0803 123 4567" is enough in Nigeria. */
export function walkInSchema(cities: readonly WalkInCity[]) {
  const party = (who: string) =>
    z.preprocess(
      (v) => {
        const p = { ...(v as Record<string, unknown>) };
        const country = cities.find((c) => c.id === p.cityId)?.countryCode ?? "NG";
        const phone = parsePhone(String(p.phone ?? ""), country as CountryCode);
        return { ...p, phone: phone.valid ? phone.e164 : "" };
      },
      z.object({
        name: z.string().trim().min(2, `Enter the ${who}'s name`).max(120, "Keep the name under 120 characters"),
        phone: z.string().min(1, `Enter the ${who}'s phone number`),
        email: z.union([z.literal(""), z.email("Check the email address")]),
        address: z.string().trim().min(3, `Enter the ${who}'s address`).max(200, "Keep this under 200 characters"),
        cityId: z.string().refine((id) => cities.some((c) => c.id === id), "Choose a city"),
      }),
    );
  return z
    .object({
      from: party("sender"),
      to: party("receiver"),
      parcels: z.array(parcel).min(1).max(20),
      method: z.enum(COUNTER_METHODS, { error: "Choose how the customer paid" }),
      receipt: z.string().trim().max(MAX_RECEIPT, `Keep this under ${MAX_RECEIPT} characters`),
      termsAccepted: z.literal(true, { error: "The customer has to accept the terms" }),
      dutiesAccepted: z.boolean(),
    })
    .superRefine((v, ctx) => {
      const receipt = COUNTER_METHOD_META[v.method].receipt;
      if (receipt && v.receipt.replace(/\s/g, "").length < MIN_RECEIPT)
        ctx.addIssue({ code: "custom", path: ["receipt"], message: `Enter the ${receipt.label.replace(/^T/, "t")}` });
    });
}
export type WalkIn = z.output<ReturnType<typeof walkInSchema>>;

/** The parcels as every booking stores them. Contents not typed yet are left out. */
export const walkInParcels = (parcels: WalkInQuote["parcels"]): AccountBooking["parcels"] =>
  parcels.map((p) => ({
    quantity: p.pieces,
    weightKg: p.weightKg,
    lengthCm: p.lengthCm,
    widthCm: p.widthCm,
    heightCm: p.heightCm,
    items:
      p.contents.length < 3
        ? []
        : [{ description: p.contents, category: "parcel", quantity: 1, declaredValueMinor: p.value }],
  }));

/** The customer is at the counter, so the parcel is always dropped off. */
export function walkInBooking(v: WalkIn, serviceTier: ServiceTier, cities: readonly WalkInCity[]): AccountBooking {
  const address = (p: WalkIn["from"]) => {
    const city = cities.find((c) => c.id === p.cityId)!;
    return { name: p.name, phone: p.phone, line1: p.address, city: city.name, countryCode: city.countryCode };
  };
  return {
    originCityId: v.from.cityId,
    destinationCityId: v.to.cityId,
    serviceTier,
    handover: "drop_off",
    pickupAddress: address(v.from),
    deliveryAddress: address(v.to),
    receiverEmail: v.to.email,
    parcels: walkInParcels(v.parcels),
  };
}
