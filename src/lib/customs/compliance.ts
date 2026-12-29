/**
 * International booking rules (Phase 8): duties and taxes disclosure before payment, and
 * an identity check for personal senders above a declared-value threshold.
 */

type Parcelish = { quantity?: number; items: { declaredValueMinor: number }[] };

/** Declared value of a booking: item lines are totals per parcel, times identical parcels. */
export function declaredTotalMinor(parcels: readonly Parcelish[]): number {
  return parcels.reduce(
    (sum, p) => sum + (p.quantity ?? 1) * p.items.reduce((n, i) => n + (Number(i.declaredValueMinor) || 0), 0),
    0,
  );
}

export type KycStatus = "none" | "pending" | "approved" | "rejected";

/**
 * Businesses are verified as a company (KYB) before they can book, so only personal
 * senders need the individual check, and only on international routes above the threshold.
 */
export function needsSenderKyc(input: {
  international: boolean;
  forBusiness: boolean;
  declaredMinor: number;
  thresholdMinor: number;
  status: KycStatus;
}): boolean {
  if (!input.international || input.forBusiness || input.status === "approved") return false;
  return input.declaredMinor > input.thresholdMinor;
}

export type DutiesPayer = "receiver" | "sender" | null;

/** Plain-language disclosure shown, and accepted, before paying for an international shipment. */
export function dutiesDisclosure(payer: DutiesPayer): { title: string; points: string[] } {
  return {
    title: "Duties and taxes are not included in this price",
    points: [
      "Customs in the destination country charges import duty, VAT and any clearance fees based on the declared value, the HS code and its own rules.",
      payer === "sender"
        ? "On this route the sender pays duties and taxes. JMS will contact you with the amount before release."
        : payer === "receiver"
          ? "On this route the receiver pays duties and taxes before the shipment is released."
          : "Who pays on this route (sender or receiver) is being confirmed by JMS. Until then, expect the receiver to be asked to pay before release.",
      "Declare every item truthfully. Under-declared goods can be held, fined or returned at the sender's cost.",
      "Shipments are not released until duties and taxes are paid. Storage charges may apply while they are held.",
    ],
  };
}

export const ID_TYPES = [
  { value: "nin", label: "National Identification Number (NIN) slip or card" },
  { value: "international_passport", label: "International passport" },
  { value: "drivers_licence", label: "Driver's licence" },
  { value: "voters_card", label: "Permanent voter's card" },
  { value: "ghana_card", label: "Ghana Card" },
] as const;
export type IdType = (typeof ID_TYPES)[number]["value"];
