"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { LABEL_ROLES } from "@/lib/auth/roles";
import { walkInBooking, walkInParcels, walkInQuoteSchema, walkInSchema, type WalkInQuote } from "@/lib/booking/walk-in";
import { siteUrl } from "@/lib/config/brand";
import type { DutiesPayer } from "@/lib/customs/compliance";
import type { Ticket } from "@/lib/labels/ticket";
import { SERVICE_TIERS, type ServiceTier } from "@/lib/network/types";
import { COUNTER_METHODS, type CounterMethod } from "@/lib/payments/counter";
import type { PriceLine } from "@/lib/pricing/engine";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { bookingCompliance } from "@/server/compliance/booking";
import { qrSvg } from "@/server/content/qr";
import { adminDb } from "@/server/db";
import { loadShipmentLabels } from "@/server/documents/labels";
import { lockQuotes, priceBookings } from "@/server/merchant/booking";
import { getNetwork } from "@/server/network/repository";
import { COUNTER_NOT_READY, counterProblem, getCounterMethods } from "@/server/payments/counter";
import { recordAudit } from "@/server/security/audit";

type Failure = { ok: false; message: string };
const fail = (message: string): Failure => ({ ok: false, message });
const SIGN_IN = "Sign in with a staff account that handles shipments to book a walk-in customer.";

export type WalkInOption = {
  tier: ServiceTier;
  amountMinor: number;
  currency: "NGN" | "GHS";
  lines: PriceLine[];
  daysMin: number;
  daysMax: number;
};
export type WalkInPrice = {
  ok: true;
  options: WalkInOption[];
  international: boolean;
  dutiesPayer: DutiesPayer;
  declaredMinor: number;
  /** Above the identity-check threshold: only a customer verified in their own account can send it. */
  needsIdentity: boolean;
};

/** Staff may only book from a city they are assigned to. */
async function mayBookFrom(cityId: string): Promise<boolean> {
  const scope = await getAdminScope();
  return scope.available && (scope.originCities === null || scope.originCities.includes(cityId));
}

/** Every open service between the two cities with its published price. Nothing is saved. */
async function quote(q: WalkInQuote): Promise<WalkInPrice | Failure> {
  const parcels = walkInParcels(q.parcels);
  const results = await priceBookings(
    SERVICE_TIERS.map((serviceTier) => ({
      originCityId: q.fromCityId,
      destinationCityId: q.toCityId,
      serviceTier,
      parcels,
    })),
  );
  const priced = results.flatMap((r) => (r.ok ? [r] : [])).sort((a, b) => a.amountMinor - b.amountMinor);
  const first = priced[0];
  if (!first) {
    const problem = results.find((r) => !r.ok && r.code !== "route_not_serviceable") ?? results[0];
    if (!problem || problem.ok || problem.code === "route_not_serviceable")
      return fail("JMS has no open route between these cities yet.");
    return fail(
      problem.code === "review_required"
        ? "These contents need a review by JMS operations before they can be booked."
        : problem.code === "rate_unavailable"
          ? "This route has no approved price yet, so it cannot be booked. An admin sets it under Routes."
          : problem.message,
    );
  }
  const network = await getNetwork();
  const country = (id: string) => network.cities.find((c) => c.id === id)?.countryCode ?? "";
  const compliance = await bookingCompliance({
    userId: null,
    forBusiness: false,
    originCountry: country(q.fromCityId),
    destinationCountry: country(q.toCityId),
    routeIds: priced.map((p) => p.routeId),
    currency: first.currency,
    parcels,
  });
  return {
    ok: true,
    options: priced.map((p) => ({
      tier: p.booking.serviceTier,
      amountMinor: p.amountMinor,
      currency: p.currency,
      lines: p.breakdown.lines,
      daysMin: p.transitDaysMin,
      daysMax: p.transitDaysMax,
    })),
    international: compliance.international,
    dutiesPayer: compliance.dutiesPayer,
    declaredMinor: compliance.declaredMinor,
    needsIdentity: compliance.kyc.required,
  };
}

export async function priceWalkIn(input: unknown): Promise<WalkInPrice | Failure> {
  const access = await requireStaffActor(LABEL_ROLES);
  if (!access.ok) return fail(SIGN_IN);
  const parsed = walkInQuoteSchema.safeParse(input);
  if (!parsed.success) return fail("Check the cities, weight and size.");
  if (!(await mayBookFrom(parsed.data.fromCityId)))
    return fail("That city is outside the locations you are assigned to.");
  return quote(parsed.data);
}

export type WalkInBooked = {
  ok: true;
  trackingId: string;
  ticket: Ticket;
  qr: string;
  amountMinor: number;
  currency: "NGN" | "GHS";
  method: CounterMethod;
};

const requestSchema = z.object({
  /** Made once per form, so a double click or a retry books once. */
  requestId: z.uuid(),
  tier: z.enum(SERVICE_TIERS),
  /** The amount staff saw and collected. The booking is refused if the price has moved since. */
  amountMinor: z.number().int().positive(),
  form: z.unknown(),
});

/** Books and records the payment in one database transaction, then returns the real ticket. */
export async function bookWalkIn(input: unknown): Promise<WalkInBooked | Failure> {
  const access = await requireStaffActor(LABEL_ROLES);
  if (!access.ok) return fail(SIGN_IN);
  const request = requestSchema.safeParse(input);
  if (!request.success) return fail("Choose a service first.");
  const { cities } = await getNetwork();
  const form = walkInSchema(cities).safeParse(request.data.form);
  if (!form.success) return fail(form.error.issues[0]?.message ?? "Check the booking details.");
  const v = form.data;
  if (!(await mayBookFrom(v.from.cityId))) return fail("That city is outside the locations you are assigned to.");
  const methods = await getCounterMethods();
  if (!methods) return fail(COUNTER_NOT_READY);
  if (!methods.includes(v.method)) return fail("JMS counters do not accept this way of paying at the moment.");

  const [priced] = await priceBookings([walkInBooking(v, request.data.tier, cities)]);
  if (!priced?.ok) {
    const problem = await quote({ fromCityId: v.from.cityId, toCityId: v.to.cityId, parcels: v.parcels });
    return problem.ok ? fail("This service is not open on this route. Choose another one.") : problem;
  }
  if (priced.amountMinor !== request.data.amountMinor)
    return fail("The price changed while you were booking. Check the new amount with the customer.");
  const compliance = await bookingCompliance({
    userId: null,
    forBusiness: false,
    originCountry: priced.booking.pickupAddress.countryCode,
    destinationCountry: priced.booking.deliveryAddress.countryCode,
    routeIds: [priced.routeId],
    currency: priced.currency,
    parcels: priced.booking.parcels,
  });
  if (compliance.international && !v.dutiesAccepted)
    return fail("The customer has to accept the duties and taxes notice first.");
  if (compliance.kyc.required)
    return fail(
      "This value needs an identity check. The customer has to verify their ID in a JMS account and book there.",
    );

  const db = adminDb();
  const [quoteId] = await lockQuotes([priced], { staffId: access.actor.id, senderEmail: v.from.email || null });
  const { data: shipmentId, error } = await db.rpc("book_quote_at_counter", {
    p_quote_id: quoteId,
    p_method: v.method,
    p_receipt: v.receipt,
    p_request_id: request.data.requestId,
    p_staff: access.actor.id,
  });
  if (error) return fail(counterProblem(error));

  const [ticket] = await loadShipmentLabels([shipmentId as string]);
  const trackingId = ticket?.trackingId;
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "walk_in_booked",
    entityType: "shipment",
    entityId: shipmentId as string,
    after: {
      tracking_id: trackingId,
      route_id: priced.routeId,
      amount_minor: priced.amountMinor,
      currency: priced.currency,
      method: v.method,
      receipt: v.method === "cash" ? null : v.receipt,
    },
  });
  revalidatePath("/admin/shipments");
  if (!ticket || !trackingId) return fail("It is booked. Open it under Shipments to print its ticket.");
  return {
    ok: true,
    trackingId,
    ticket,
    qr: qrSvg(`${siteUrl()}/track/${trackingId}`),
    amountMinor: priced.amountMinor,
    currency: priced.currency,
    method: v.method,
  };
}

/** Settings: which ways of paying the counters accept. */
export async function updateCounterMethods(input: unknown): Promise<{ ok: boolean; message: string }> {
  const parsed = z.array(z.enum(COUNTER_METHODS)).safeParse(input);
  if (!parsed.success) return fail("Choose from cash, bank transfer and POS.");
  const access = await requireStaffActor(["super_admin"]);
  if (!access.ok) return fail("Only a super admin can change how counters take payment.");
  const db = adminDb();
  const { data: before } = await db.from("counter_payment_methods").select("method,is_enabled,is_placeholder");
  const change = (enabled: boolean, methods: CounterMethod[]) =>
    methods.length
      ? db
          .from("counter_payment_methods")
          .update({ is_enabled: enabled, is_placeholder: false, updated_by: access.actor.id })
          .in("method", methods)
      : { error: null };
  const results = await Promise.all([
    change(true, parsed.data),
    change(
      false,
      COUNTER_METHODS.filter((m) => !parsed.data.includes(m)),
    ),
  ]);
  if (results.some((r) => r.error)) return fail("Could not save the payment methods.");
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "counter_payment_methods_updated",
    entityType: "counter_payment_methods",
    before,
    after: { accepted: parsed.data },
  });
  revalidatePath("/admin/settings/compliance");
  revalidatePath("/admin/labels");
  return { ok: true, message: parsed.data.length ? "Saved." : "Saved. Walk-in booking is off until one is accepted." };
}
