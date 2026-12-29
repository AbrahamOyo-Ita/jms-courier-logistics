"use server";

import { fromLagosInput } from "@/lib/dates/calendar";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  cancelTicketSchema,
  caseSchema,
  confirmBookingSchema,
  holdAnySeatsSchema,
  holdSeatsSchema,
  luggageSchema,
  ratingSchema,
} from "@/lib/transport/schemas";
import { formatMoney, type Currency } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { initializeCheckout, providerFor } from "@/server/payments/providers";
import { consume, limitKey, tooManyMessage } from "@/server/security/rate-limit";
import { queueTransportNotice } from "@/server/transport/notify";
import { rpcMessage, signedInUser } from "@/server/transport/context";

/**
 * Passenger side of transport (Phases 11–14). Seat holds, payment and cancellations
 * run inside Postgres functions that lock the seat rows and post to the ledger, so the
 * browser never decides a price, a seat or a refund (CLAUDE.md §A9 rules 3–4).
 */
type Result<T = object> = ({ ok: true; message?: string } & T) | { ok: false; message: string; code?: string };
const fail = (message: string, code?: string): { ok: false; message: string; code?: string } => ({
  ok: false,
  message,
  code,
});
const SIGN_IN = "Sign in to continue.";

export async function holdSeats(input: unknown): Promise<Result<{ holdId: string; expiresAt: string }>> {
  const parsed = holdSeatsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Choose your seats.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN, "signin");
  const limit = await consume(limitKey("seat-hold", user.id), { max: 30, windowSeconds: 600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const db = adminDb();
  const { data, error } = await db.rpc("hold_seats", {
    p_trip: parsed.data.tripId,
    p_user: user.id,
    p_seats: parsed.data.seats,
  });
  if (error || !data) return fail(rpcMessage(error, "We couldn't hold those seats. Please try again."));
  const { data: hold } = await db.from("seat_holds").select("expires_at").eq("id", data).single();
  return { ok: true, holdId: data as string, expiresAt: hold?.expires_at as string };
}

/** Services without a seat map (scheduled flights): JMS picks the seats. */
export async function holdAnySeats(
  input: unknown,
): Promise<Result<{ holdId: string; expiresAt: string; seats: string[] }>> {
  const parsed = holdAnySeatsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Choose how many seats.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN, "signin");
  const limit = await consume(limitKey("seat-hold", user.id), { max: 30, windowSeconds: 600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const db = adminDb();
  const { data, error } = await db.rpc("hold_any_seats", {
    p_trip: parsed.data.tripId,
    p_user: user.id,
    p_count: parsed.data.count,
  });
  if (error || !data)
    return fail(
      error?.message === "seat_unavailable"
        ? "Not enough seats left on this departure."
        : rpcMessage(error, "We couldn't hold seats. Please try again."),
    );
  const { data: hold } = await db.from("seat_holds").select("expires_at,seats").eq("id", data).single();
  return {
    ok: true,
    holdId: data as string,
    expiresAt: hold?.expires_at as string,
    seats: (hold?.seats as string[]) ?? [],
  };
}

export async function releaseHold(holdId: string): Promise<void> {
  const user = await signedInUser();
  if (!user || !z.uuid().safeParse(holdId).success) return;
  const db = adminDb();
  const { data: hold } = await db
    .from("seat_holds")
    .select("id,status")
    .eq("id", holdId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!hold || hold.status !== "active") return;
  await db
    .from("trip_seats")
    .update({ state: "available", hold_id: null, hold_expires_at: null })
    .eq("hold_id", holdId)
    .eq("state", "held");
  await db.from("seat_holds").update({ status: "released" }).eq("id", holdId);
}

export async function confirmBooking(
  input: unknown,
): Promise<
  | Result<{ bookingId: string }>
  | { ok: false; message: string; code: "insufficient_funds"; shortfallMinor: number; currency: Currency }
> {
  const parsed = confirmBookingSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the passenger details.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN, "signin");
  const db = adminDb();
  const { data, error } = await db.rpc("confirm_transport_booking", {
    p_hold: parsed.data.holdId,
    p_user: user.id,
    p_passengers: parsed.data.passengers.map((p) => ({
      ...p,
      phone: p.phone || "",
      idType: p.idType || "",
      idLast4: p.idLast4 || "",
    })),
    p_luggage_grams: Math.round(parsed.data.luggageKg * 1000),
    p_luggage_pieces: parsed.data.luggagePieces,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (error) return fail(rpcMessage(error, "Payment failed. Nothing was charged."));
  const r = data as { status: string; booking_id?: string; shortfall_minor?: number; currency?: Currency };
  if (r.status === "confirmed" || r.status === "already_confirmed") {
    if (
      typeof (input as { whatsappOptIn?: unknown }).whatsappOptIn === "boolean" &&
      (input as { whatsappOptIn: boolean }).whatsappOptIn
    )
      await db
        .from("profiles")
        .update({ whatsapp_opt_in_at: new Date().toISOString() })
        .eq("id", user.id)
        .is("whatsapp_opt_in_at", null);
    revalidatePath("/app/trips");
    return { ok: true, bookingId: r.booking_id!, message: "Booked. Your tickets are ready." };
  }
  if (r.status === "insufficient_funds")
    return {
      ok: false,
      code: "insufficient_funds",
      shortfallMinor: Number(r.shortfall_minor),
      currency: r.currency ?? "NGN",
      message: `Your JMS wallet is ${formatMoney(Number(r.shortfall_minor), r.currency ?? "NGN")} short. Top up and your seats stay held.`,
    };
  if (r.status === "hold_expired") return fail("Your seat hold expired. Choose your seats again.", "hold_expired");
  if (r.status === "luggage_over_limit")
    return fail(
      `That's more luggage than this ticket carries (${(r as { max_kg_per_passenger?: number }).max_kg_per_passenger ?? "the limit"} kg per passenger). Book heavy goods as cargo: it travels as a separate JMS shipment.`,
      "luggage_over_limit",
    );
  if (r.status === "passenger_id_required")
    return fail("This trip needs an ID type and the last 4 characters of the ID for every passenger.", "id_required");
  return fail("This trip can't be booked right now. Choose another departure.", "not_bookable");
}

export async function cancelTicket(input: unknown): Promise<Result> {
  const parsed = cancelTicketSchema.safeParse(input);
  if (!parsed.success) return fail("Tell us why you're cancelling.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN);
  const { data, error } = await adminDb().rpc("cancel_ticket", {
    p_ticket: parsed.data.ticketId,
    p_actor: user.id,
    p_reason: parsed.data.reason,
    p_waive_fee: false,
  });
  if (error) return fail(rpcMessage(error, "Could not cancel this ticket."));
  const r = data as { status: string; refund_minor?: number; fee_minor?: number; refund_approval?: string };
  if (r.status === "not_refundable")
    return fail("It's too close to departure to cancel with a refund. Contact support if something went wrong.");
  if (r.status === "not_cancellable") return fail("This ticket can no longer be cancelled.");
  revalidatePath("/app/trips");
  return {
    ok: true,
    message:
      r.status === "already_cancelled"
        ? "Already cancelled."
        : !r.refund_minor
          ? "Ticket cancelled. No refund applies at this point."
          : r.refund_approval === "auto"
            ? "Ticket cancelled. The refund is in your JMS wallet."
            : "Ticket cancelled. Your refund is with JMS finance for approval and will be paid to your JMS wallet.",
  };
}

export async function submitRating(input: unknown): Promise<Result> {
  const parsed = ratingSchema.safeParse(input);
  if (!parsed.success) return fail("Rate every item from 1 to 5.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN);
  const { bookingId, review, ...scores } = parsed.data;
  const { data, error } = await adminDb().rpc("submit_trip_rating", {
    p_booking: bookingId,
    p_user: user.id,
    p_scores: scores,
    p_review: review ?? null,
  });
  if (error) return fail(rpcMessage(error, "Could not save your rating."));
  if (data === "not_travelled") return fail("You can rate a trip after you've travelled on it.");
  if (data === "locked") return fail("Ratings can be changed for 7 days after you submit them.");
  revalidatePath(`/app/trips/${bookingId}`);
  return { ok: true, message: "Thank you. Your rating helps us keep drivers and operators accountable." };
}

export async function openTransportCase(form: FormData): Promise<Result<{ caseId: string }>> {
  const parsed = caseSchema.safeParse({
    bookingId: form.get("bookingId"),
    kind: form.get("kind"),
    category: form.get("category"),
    description: form.get("description"),
    occurredAt: form.get("occurredAt") || undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the report.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN);
  const limit = await consume(limitKey("transport-case", user.id), { max: 10, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const db = adminDb();
  const { data: b } = await db
    .from("transport_bookings")
    .select("id,trip_id,trips!inner(driver_id,operator_id,mode,reference)")
    .eq("id", parsed.data.bookingId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!b) return fail("Booking not found.");
  const trip = b.trips as unknown as { driver_id: string; operator_id: string; mode: string; reference: string };
  const incident = parsed.data.kind === "safety_incident";
  const severity = incident
    ? ["accident", "medical", "security", "harassment"].includes(parsed.data.category)
      ? "urgent"
      : "high"
    : "normal";
  const { data: row, error } = await db
    .from("transport_cases")
    .insert({
      kind: parsed.data.kind,
      category: parsed.data.category,
      severity,
      user_id: user.id,
      booking_id: b.id,
      trip_id: b.trip_id,
      driver_id: trip.driver_id,
      operator_id: trip.operator_id,
      mode: trip.mode,
      description: parsed.data.description,
      occurred_at: parsed.data.occurredAt ? fromLagosInput(parsed.data.occurredAt) : null,
    })
    .select("id,reference")
    .single();
  if (error || !row) return fail("Could not submit your report. Please try again.");

  const file = form.get("evidence");
  if (file instanceof File && file.size > 0) {
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type) || file.size > 10 * 1024 * 1024)
      return {
        ok: true,
        caseId: row.id,
        message: `Report ${row.reference} sent, but the attachment must be a photo or PDF under 10 MB.`,
      };
    const path = `${row.id}/${crypto.randomUUID()}.${file.type === "application/pdf" ? "pdf" : file.type.split("/")[1]}`;
    const { error: upErr } = await db.storage
      .from("transport-evidence")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (!upErr)
      await db.from("transport_case_events").insert({
        case_id: row.id,
        kind: "evidence",
        storage_path: path,
        actor_id: user.id,
        visible_to_customer: true,
      });
  }

  // Safety incidents alert the transport managers for the mode straight away.
  if (incident) {
    const roles = ["super_admin", "transport_manager", `${trip.mode}_transport_manager`];
    const { data: managers } = await db.from("user_roles").select("user_id").in("role", roles);
    for (const m of new Set((managers ?? []).map((x) => x.user_id as string)))
      await queueTransportNotice({
        userId: m,
        key: `case:${row.id}:alert`,
        kind: "safety_alert",
        title: `Safety incident on ${trip.reference}`,
        body: `${row.reference}: ${parsed.data.category.replaceAll("_", " ")}. Open the case now.`,
        href: `/admin/transport/cases/${row.id}`,
        urgent: true,
      });
  }
  await queueTransportNotice({
    userId: user.id,
    key: `case:${row.id}:received`,
    kind: "case_received",
    title: `Report ${row.reference} received`,
    body: incident
      ? "Our safety team has been alerted. If anyone is in danger, call emergency services first."
      : "Our team will review it and reply within the published response time.",
    href: `/app/trips/cases/${row.id}`,
  });
  revalidatePath(`/app/trips/${b.id}`);
  return { ok: true, caseId: row.id, message: `Report ${row.reference} sent.` };
}

export async function customerCaseMessage(input: unknown): Promise<Result> {
  const parsed = z.object({ caseId: z.uuid(), body: z.string().trim().min(2).max(4000) }).safeParse(input);
  if (!parsed.success) return fail("Write a message.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN);
  const db = adminDb();
  const { data: c } = await db
    .from("transport_cases")
    .select("id,status")
    .eq("id", parsed.data.caseId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!c || c.status === "closed") return fail("This case is closed.");
  await db.from("transport_case_events").insert({
    case_id: c.id,
    kind: "customer_message",
    body: parsed.data.body,
    actor_id: user.id,
    visible_to_customer: true,
  });
  revalidatePath(`/app/trips/cases/${c.id}`);
  return { ok: true, message: "Message sent." };
}

/**
 * Luggage collection (A9 rule 5): checks that JMS logistics serves the two cities, then
 * prepares an ordinary shipment booking (its own tracking ID, price and payment) in the
 * booking wizard. The paid shipment is linked back by a database trigger.
 */
export async function requestLuggageCollection(input: unknown): Promise<Result<{ next: string }>> {
  const parsed = luggageSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the luggage details.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN);
  const db = adminDb();
  const { data: b } = await db
    .from("transport_bookings")
    .select("id,status,trips!inner(route_id)")
    .eq("id", parsed.data.bookingId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!b || b.status === "cancelled") return fail("Booking not found.");
  const routeId = (b.trips as unknown as { route_id: string }).route_id;
  const { data: route } = await db
    .from("transport_routes")
    .select(
      "origin:terminals!transport_routes_origin_terminal_id_fkey(city_id),destination:terminals!transport_routes_destination_terminal_id_fkey(city_id)",
    )
    .eq("id", routeId)
    .single();
  const originCityId = (route?.origin as unknown as { city_id: string } | null)?.city_id;
  const destinationCityId = (route?.destination as unknown as { city_id: string } | null)?.city_id;
  if (!originCityId || !destinationCityId) return fail("Could not find the cities for this trip.");
  const { count } = await db
    .from("routes")
    .select("id", { count: "exact", head: true })
    .eq("origin_city_id", originCityId)
    .eq("destination_city_id", destinationCityId)
    .eq("is_active", true);
  if (!count) {
    await db
      .from("route_interest")
      .insert({ origin_city: originCityId, destination_city: destinationCityId, email: user.email })
      .then(
        () => null,
        () => null,
      );
    return fail(
      "JMS logistics doesn't collect luggage on this route yet. We've noted your interest and will tell you when it opens.",
      "unserviceable",
    );
  }
  const draft = {
    originCityId,
    destinationCityId,
    handover: "pickup",
    pickupAddress: parsed.data.collection,
    deliveryAddress: parsed.data.destination,
    parcels: parsed.data.pieces.map((p) => ({
      quantity: 1,
      weightKg: p.weightKg,
      lengthCm: p.lengthCm,
      widthCm: p.widthCm,
      heightCm: p.heightCm,
      items: [{ description: p.description, category: "Personal luggage", quantity: 1, declaredValueMinor: 0 }],
    })),
  };
  const { data: d, error } = await db
    .from("booking_drafts")
    .insert({ user_id: user.id, data: draft })
    .select("id")
    .single();
  if (error || !d) return fail("Could not prepare the luggage booking.");
  await db
    .from("booking_drafts")
    .update({ data: { ...draft, draftId: d.id } })
    .eq("id", d.id);
  await db.from("luggage_requests").insert({
    booking_id: b.id,
    user_id: user.id,
    draft_id: d.id,
    pieces: parsed.data.pieces,
    collection_address: parsed.data.collection,
    destination_address: parsed.data.destination,
    preferred_time: parsed.data.preferredTime || null,
  });
  return {
    ok: true,
    next: "/app/ship/new",
    message: "Choose a service and pay for the collection. It gets its own tracking number.",
  };
}

/** Personal wallet top-up (wallet_topups supports user wallets; confirmed by the provider). */
export async function topUpPersonalWallet(input: unknown): Promise<Result<{ url: string }>> {
  const parsed = z
    .object({
      amountMinor: z.number().int().min(100_00).max(100_000_000_00),
      currency: z.enum(["NGN", "GHS"]).default("NGN"),
      returnTo: z.string().optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Top up at least 100.00.");
  const user = await signedInUser();
  if (!user) return fail(SIGN_IN);
  if (!user.email) return fail("Add an email address to pay online.");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return fail("Checkout callback is not configured.");
  const limit = await consume(limitKey("wallet-topup", user.id), { max: 10, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const reference = `JMSTOP-${crypto.randomUUID()}`;
  const provider = providerFor(parsed.data.currency);
  const db = adminDb();
  const { data: topup, error } = await db
    .from("wallet_topups")
    .insert({
      user_id: user.id,
      requested_by: user.id,
      provider,
      reference,
      amount_minor: parsed.data.amountMinor,
      currency: parsed.data.currency,
    })
    .select("id")
    .single();
  if (error || !topup) return fail("Could not start the top-up.");
  const back =
    parsed.data.returnTo && /^\/app\/[\w/-]*$/.test(parsed.data.returnTo) ? parsed.data.returnTo : "/app/wallet";
  try {
    const url = await initializeCheckout({
      provider,
      reference,
      amountMinor: parsed.data.amountMinor,
      currency: parsed.data.currency,
      email: user.email,
      callbackUrl: new URL(`${back}?topup=${encodeURIComponent(reference)}`, siteUrl).toString(),
    });
    await db.from("wallet_topups").update({ checkout_url: url }).eq("id", topup.id);
    return { ok: true, url };
  } catch (e) {
    await db.from("wallet_topups").update({ status: "failed" }).eq("id", topup.id);
    return fail((e as Error).message);
  }
}

/** Live state for the passenger trip page (polled while the page is open). */
export async function tripLive(bookingId: string): Promise<{
  status: string;
  isDelayed: boolean;
  delayMinutes: number;
  arrivalAt: string;
  location: { lat: number; lng: number; speedKmh: number | null; at: string } | null;
} | null> {
  if (!z.uuid().safeParse(bookingId).success) return null;
  const user = await signedInUser();
  if (!user) return null;
  const db = adminDb();
  const { data: b } = await db
    .from("transport_bookings")
    .select("trip_id")
    .eq("id", bookingId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!b) return null;
  const [{ data: t }, { data: loc }] = await Promise.all([
    db.from("trips").select("status,is_delayed,delay_minutes,arrival_at").eq("id", b.trip_id).single(),
    db
      .from("trip_locations")
      .select("lat,lng,speed_kmh,recorded_at")
      .eq("trip_id", b.trip_id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!t) return null;
  return {
    status: t.status,
    isDelayed: t.is_delayed,
    delayMinutes: t.delay_minutes,
    arrivalAt: t.arrival_at,
    location: loc ? { lat: loc.lat, lng: loc.lng, speedKmh: loc.speed_kmh, at: loc.recorded_at } : null,
  };
}
