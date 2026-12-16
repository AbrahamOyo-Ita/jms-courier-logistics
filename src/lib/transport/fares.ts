/**
 * Fare and cancellation arithmetic, mirroring public.price_seat_hold() and
 * public.cancellation_fee_bps(). The database is authoritative at checkout; this copy
 * prices the summary panel as the customer types. Integer minor units only (A5.6).
 */
export type PassengerType = "adult" | "child" | "infant";

export type FareRule = {
  adultFareMinor: number;
  childFareBps: number;
  infantFareMinor: number;
  freeLuggageKg: number;
  excessLuggagePerKgMinor: number;
};

export type PolicyTier = { min_hours: number; fee_bps: number };

/** A configured service charge (client decision §7), as trip_booking_terms() returns it. */
export type ServiceCharge = {
  id: string;
  label: string;
  flat_minor: number;
  percent_bps: number;
  per: "booking" | "passenger";
  refundable: boolean;
};

export function serviceChargeFor(charge: ServiceCharge, fareMinor: number, passengers: number): number {
  return (
    Number(charge.flat_minor) * (charge.per === "passenger" ? passengers : 1) +
    Math.round((fareMinor * charge.percent_bps) / 10000)
  );
}

export function passengerFare(rule: FareRule, type: PassengerType): number {
  if (type === "child") return Math.round((rule.adultFareMinor * rule.childFareBps) / 10000);
  if (type === "infant") return rule.infantFareMinor;
  return rule.adultFareMinor;
}

export function priceBooking(
  rule: FareRule & { maxLuggageKgPerPassenger?: number | null },
  passengers: PassengerType[],
  luggageGrams: number,
  charges: ServiceCharge[] = [],
) {
  const fareMinor = passengers.reduce((sum, p) => sum + passengerFare(rule, p), 0);
  const payers = passengers.filter((p) => p !== "infant").length;
  const freeGrams = rule.freeLuggageKg * 1000 * payers;
  const excessGrams = Math.max(0, Math.round(luggageGrams) - freeGrams);
  const luggageFeeMinor = Math.ceil(excessGrams / 1000) * rule.excessLuggagePerKgMinor;
  const lines = charges.map((c) => ({
    label: c.label,
    amountMinor: serviceChargeFor(c, fareMinor, passengers.length),
  }));
  const serviceChargeMinor = lines.reduce((s, l) => s + l.amountMinor, 0);
  const maxKg = rule.maxLuggageKgPerPassenger ?? null;
  return {
    fareMinor,
    luggageFeeMinor,
    serviceChargeMinor,
    serviceChargeLines: lines,
    totalMinor: fareMinor + luggageFeeMinor + serviceChargeMinor,
    freeLuggageKg: freeGrams / 1000,
    excessKg: Math.ceil(excessGrams / 1000),
    // Mirrors price_seat_hold(): luggage above the ceiling is cargo, booked separately (§6).
    maxLuggageKg: maxKg === null ? null : maxKg * Math.max(payers, 1),
    luggageOverLimit: maxKg !== null && Math.round(luggageGrams) > maxKg * 1000 * Math.max(payers, 1),
  };
}

/** Fee in basis points for cancelling with `hoursLeft` to go; null = no refund. */
export function cancellationFeeBps(policy: PolicyTier[], hoursLeft: number): number | null {
  const tier = [...policy].filter((t) => t.min_hours <= hoursLeft).sort((a, b) => b.min_hours - a.min_hours)[0];
  return tier ? tier.fee_bps : null;
}

export function refundFor(fareMinor: number, policy: PolicyTier[], hoursLeft: number) {
  const bps = cancellationFeeBps(policy, hoursLeft);
  if (bps === null) return null;
  const feeMinor = Math.round((fareMinor * bps) / 10000);
  return { feeMinor, refundMinor: fareMinor - feeMinor, feeBps: bps };
}

/** Plain-language policy lines for the checkout and ticket pages. */
export function describePolicy(policy: PolicyTier[]): string[] {
  const tiers = [...policy].sort((a, b) => b.min_hours - a.min_hours);
  const lines = tiers.map(
    (t) => `${t.min_hours}+ hours before departure: ${t.fee_bps === 0 ? "full refund" : `${t.fee_bps / 100}% fee`}`,
  );
  const last = tiers.at(-1);
  lines.push(last ? `Less than ${last.min_hours} hours before departure: no refund` : "Tickets are not refundable");
  return lines;
}

/** Commission split at completion (mirrors record_trip_event 'completed'). */
export function splitEarning(heldMinor: number, commissionBps: number) {
  const commissionMinor = Math.round((heldMinor * commissionBps) / 10000);
  return { commissionMinor, netMinor: heldMinor - commissionMinor };
}
