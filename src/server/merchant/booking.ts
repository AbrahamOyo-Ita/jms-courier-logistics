import "server-only";

import { z } from "zod";
import {
  accountBookingSchema,
  type AccountBooking,
  type BookingProblem,
  type PaymentMethod,
} from "@/lib/merchant/booking-schema";
import { calculatePrice, kgToGrams, type PriceBreakdown, type RateCard } from "@/lib/pricing/engine";
import { screenDescription, screeningOutcome } from "@/lib/screening/screen";
import { adminDb } from "@/server/db";
import { getProhibitedItems } from "@/server/screening/repository";

/** What a price needs. Addresses are checked when they are there. */
type Priceable = Pick<AccountBooking, "originCityId" | "destinationCityId" | "serviceTier" | "parcels"> &
  Partial<Pick<AccountBooking, "pickupAddress" | "deliveryAddress">>;
export type PricedBooking<B extends Priceable = AccountBooking> = {
  ok: true;
  booking: B;
  routeId: string;
  rateCardId: string;
  amountMinor: number;
  currency: "NGN" | "GHS";
  breakdown: PriceBreakdown;
  transitDaysMin: number;
  transitDaysMax: number;
  /** Crosses a border: the duties and taxes disclosure must be accepted before payment. */
  international: boolean;
};
export type PriceResult<B extends Priceable = AccountBooking> = PricedBooking<B> | ({ ok: false } & BookingProblem);

type RateRow = Record<string, unknown> & { id: string; route_id: string };
const cardOf = (rate: RateRow): RateCard => ({
  currency: rate.currency as RateCard["currency"],
  basis: rate.basis as RateCard["basis"],
  baseRate: Number(rate.base_rate),
  perUnitRate: Number(rate.per_unit_rate),
  routeRateMultiplierBps: Number(rate.route_rate_multiplier_bps),
  volumetricDivisor: Number(rate.volumetric_divisor),
  fuelSurchargeBps: Number(rate.fuel_surcharge_bps),
  customsHandlingFee: Number(rate.customs_handling_fee),
  marginBps: Number(rate.margin_bps),
  minCharge: Number(rate.min_charge),
});

/** Validates each booking, then prices it (priceBookings). */
export async function priceAccountBookings(inputs: unknown[]): Promise<PriceResult[]> {
  const parsed = inputs.map((input) => accountBookingSchema.safeParse(input));
  const priced = (await priceBookings(parsed.flatMap((p) => (p.success ? [p.data] : [])))).values();
  return parsed.map((p) =>
    p.success
      ? priced.next().value!
      : {
          ok: false,
          code: "invalid_request",
          message: p.error.issues[0]?.message ?? "Check the booking details.",
          fieldErrors: z.flattenError(p.error).fieldErrors as Record<string, string[]>,
        },
  );
}

/**
 * Checks serviceability (A5 rule 1), screens every item (rule 10) and prices each booking on
 * its route's current published rate card. Loads the network once, so a 500-row upload costs
 * a handful of queries. Nothing is written.
 */
export async function priceBookings<B extends Priceable>(bookings: B[]): Promise<PriceResult<B>[]> {
  if (!bookings.length) return [];
  const db = adminDb();
  const cityIds = [...new Set(bookings.flatMap((b) => [b.originCityId, b.destinationCityId]))];
  const now = new Date().toISOString();
  const [citiesResult, routesResult, list] = await Promise.all([
    db.from("cities").select("id,country_code").in("id", cityIds),
    db
      .from("routes")
      .select("id,origin_city_id,destination_city_id,service_tier,transit_days_min,transit_days_max")
      .eq("is_active", true)
      .in("origin_city_id", cityIds),
    getProhibitedItems(),
  ]);
  if (citiesResult.error || routesResult.error) throw new Error("The network could not be loaded.");
  const country = new Map((citiesResult.data ?? []).map((c) => [c.id as string, c.country_code as string]));
  const routes = (routesResult.data ?? []) as {
    id: string;
    origin_city_id: string;
    destination_city_id: string;
    service_tier: string;
    transit_days_min: number;
    transit_days_max: number;
  }[];
  const { data: rates, error: rateError } = routes.length
    ? await db
        .from("rate_cards")
        .select("*")
        .in(
          "route_id",
          routes.map((r) => r.id),
        )
        .eq("is_published", true)
        .eq("placeholder", false)
        .lte("effective_from", now)
        .or(`effective_to.is.null,effective_to.gt.${now}`)
        .order("version", { ascending: false })
    : { data: [] as RateRow[], error: null };
  if (rateError) throw new Error("Rates could not be loaded.");
  const rateByRoute = new Map<string, RateRow>();
  for (const rate of (rates ?? []) as RateRow[])
    if (!rateByRoute.has(rate.route_id)) rateByRoute.set(rate.route_id, rate);

  return bookings.map((b): PriceResult<B> => {
    const origin = country.get(b.originCityId);
    const destination = country.get(b.destinationCityId);
    if (!origin || !destination)
      return { ok: false, code: "route_not_serviceable", message: "Unknown origin or destination city." };
    if (
      (b.pickupAddress && b.pickupAddress.countryCode !== origin) ||
      (b.deliveryAddress && b.deliveryAddress.countryCode !== destination)
    )
      return { ok: false, code: "invalid_request", message: "Address countries must match the route's cities." };
    const route = routes.find(
      (r) =>
        r.origin_city_id === b.originCityId &&
        r.destination_city_id === b.destinationCityId &&
        r.service_tier === b.serviceTier,
    );
    if (!route)
      return {
        ok: false,
        code: "route_not_serviceable",
        message: `No active ${b.serviceTier.replaceAll("_", " ")} route from ${b.originCityId} to ${b.destinationCityId}.`,
      };
    for (const parcel of b.parcels)
      for (const item of parcel.items) {
        const outcome = screeningOutcome(screenDescription(item.description, list));
        if (outcome === "prohibited")
          return { ok: false, code: "prohibited_item", message: `“${item.description}” cannot be shipped.` };
        if (outcome !== "clear")
          return {
            ok: false,
            code: "review_required",
            message: `“${item.description}” needs a JMS staff review. Book it from the single shipment form.`,
          };
      }
    const rate = rateByRoute.get(route.id);
    if (!rate) return { ok: false, code: "rate_unavailable", message: "This route's rate is awaiting JMS approval." };
    const breakdown = calculatePrice({
      card: cardOf(rate),
      international: origin !== destination,
      parcels: b.parcels.map((x) => ({
        actualKg: x.weightKg,
        lengthCm: x.lengthCm,
        widthCm: x.widthCm,
        heightCm: x.heightCm,
        quantity: x.quantity,
      })),
    });
    if (!Number.isSafeInteger(breakdown.total) || breakdown.total <= 0)
      return { ok: false, code: "rate_unavailable", message: "The price could not be calculated." };
    return {
      ok: true,
      international: origin !== destination,
      booking: b,
      routeId: route.id,
      rateCardId: rate.id,
      amountMinor: breakdown.total,
      currency: breakdown.currency,
      breakdown,
      transitDaysMin: route.transit_days_min,
      transitDaysMax: route.transit_days_max,
    };
  });
}

/** The stored booking payload, in the shape the shipment functions read. */
export function bookingData(b: AccountBooking, originCountry: string, dutiesAcceptedAt: string | null = null) {
  return {
    reference: b.reference ?? null,
    dutiesAcceptedAt,
    handover: b.handover,
    pickupAddress: b.pickupAddress,
    deliveryAddress: b.deliveryAddress,
    receiverName: b.deliveryAddress.name,
    receiverPhone: b.deliveryAddress.phone,
    receiverEmail: b.receiverEmail || null,
    parcels: b.parcels.map((p) => ({
      quantity: p.quantity,
      actualGrams: kgToGrams(p.weightKg),
      lengthMm: Math.round(p.lengthCm * 10),
      widthMm: Math.round(p.widthCm * 10),
      heightMm: Math.round(p.heightCm * 10),
      items: p.items.map((item) => ({ ...item, originCountry: item.originCountry ?? originCountry })),
    })),
  };
}

/**
 * Locks a price for 30 minutes as quote rows. They belong to the member and the business, or,
 * for a walk-in customer without an account, to the staff member who serves them.
 */
export async function lockQuotes(
  priced: PricedBooking[],
  owner: { userId: string; orgId: string } | { staffId: string; senderEmail: string | null },
  overrideAmounts?: (number | null)[],
): Promise<string[]> {
  if (!priced.length) return [];
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
  const rows = priced.map((p, i) => ({
    ...("staffId" in owner ? { staff_id: owner.staffId } : { user_id: owner.userId, organization_id: owner.orgId }),
    route_id: p.routeId,
    rate_card_id: p.rateCardId,
    amount_minor: overrideAmounts?.[i] ?? p.amountMinor,
    currency: p.currency,
    breakdown: p.breakdown,
    booking_data: {
      ...bookingData(p.booking, p.booking.pickupAddress.countryCode, p.international ? new Date().toISOString() : null),
      ...("staffId" in owner ? { senderEmail: owner.senderEmail } : {}),
    },
    expires_at: expiresAt,
  }));
  const { data, error } = await adminDb().from("quotes").insert(rows).select("id");
  if (error || !data || data.length !== rows.length) throw new Error("Could not lock the prices.");
  return data.map((r) => r.id as string);
}

export type AccountBookingError = "insufficient_funds" | "credit_limit" | "not_approved" | "expired" | "failed";

/** Books locked quotes from the wallet or credit line in one balanced journal. */
export async function bookOnAccount(input: {
  quoteIds: string[];
  method: Exclude<PaymentMethod, "card">;
  reference: string;
  orgId: string;
  channel: "web" | "bulk" | "api";
  batchId?: string | null;
}): Promise<
  { ok: true; shipments: { quoteId: string; shipmentId: string }[] } | { ok: false; error: AccountBookingError }
> {
  const { data, error } = await adminDb().rpc("book_quotes_on_account", {
    p_quote_ids: input.quoteIds,
    p_method: input.method,
    p_reference: input.reference,
    p_org: input.orgId,
    p_channel: input.channel,
    p_batch_id: input.batchId ?? null,
  });
  if (error) {
    const m = error.message ?? "";
    const code: AccountBookingError = m.includes("Insufficient wallet")
      ? "insufficient_funds"
      : m.includes("Credit limit")
        ? "credit_limit"
        : m.includes("not approved")
          ? "not_approved"
          : m.includes("expired")
            ? "expired"
            : "failed";
    if (code === "failed")
      console.error(JSON.stringify({ level: "error", msg: "account_booking_failed", code: error.code }));
    return { ok: false, error: code };
  }
  return {
    ok: true,
    shipments: ((data ?? []) as { quote_id: string; shipment_id: string }[]).map((r) => ({
      quoteId: r.quote_id,
      shipmentId: r.shipment_id,
    })),
  };
}

export const ACCOUNT_ERROR_MESSAGE: Record<AccountBookingError, string> = {
  insufficient_funds: "Your business wallet balance is too low. Top up or pay by card.",
  credit_limit: "This would exceed your credit limit. Pay an open invoice or use the wallet.",
  not_approved: "Your business account is awaiting JMS approval.",
  expired: "The prices expired. Price the shipments again.",
  failed: "The booking could not be completed. Nothing was charged.",
};

/** Wallet and credit figures for the business in one currency (summed in the database). */
export async function getAccountBalances(orgId: string, currency: "NGN" | "GHS") {
  const db = adminDb();
  const [{ data: rows, error }, { data: limit }] = await Promise.all([
    db.rpc("org_account_balances", { p_org: orgId }),
    db.from("credit_limits").select("limit_minor,currency").eq("organization_id", orgId).maybeSingle(),
  ]);
  if (error) throw new Error("Balances could not be loaded.");
  const row = ((rows ?? []) as { currency: string; balance_minor: number; credit_used_minor: number }[]).find(
    (r) => r.currency === currency,
  );
  const creditLimit = limit && limit.currency === currency ? Number(limit.limit_minor) : 0;
  const creditUsed = Number(row?.credit_used_minor ?? 0);
  return {
    balanceMinor: Number(row?.balance_minor ?? 0),
    creditLimitMinor: creditLimit,
    creditUsedMinor: creditUsed,
    creditAvailableMinor: Math.max(0, creditLimit - creditUsed),
  };
}
