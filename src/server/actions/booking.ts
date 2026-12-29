"use server";

import { z } from "zod";
import { bookingSchema } from "@/lib/booking/schema";
import { hasPermission } from "@/lib/merchant/permissions";
import { limitKey, overLimit, PUBLIC_FORM_LIMITS } from "@/server/security/rate-limit";
import { calculatePrice, kgToGrams, type RateCard } from "@/lib/pricing/engine";
import { screenDescription, screeningOutcome } from "@/lib/screening/screen";
import { getProhibitedItems } from "@/server/screening/repository";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { initializeCheckout, providerFor } from "@/server/payments/providers";
import { bookingCompliance, type BookingCompliance } from "@/server/compliance/booking";

export async function priceBookingOptions(input: unknown): Promise<
  { ok: true; options: { tier: string; label: string; amountMinor: number; currency: "NGN" | "GHS"; breakdown: ReturnType<typeof calculatePrice>; transitDaysMin: number; transitDaysMax: number }[]; compliance: BookingCompliance } |
  { ok: false; message: string }
> {
  const partial = bookingSchema.pick({ originCityId: true, destinationCityId: true, parcels: true, organizationId: true }).safeParse(input);
  if (!partial.success) return { ok: false, message: "Enter route and parcel details first." };
  if (!adminConfigured()) return { ok: false, message: "Live prices are not connected yet." };
  const db = adminDb();
  const { data: routes, error } = await db.from("routes")
    .select("id,service_tier,requires_customs,transit_days_min,transit_days_max")
    .eq("origin_city_id", partial.data.originCityId)
    .eq("destination_city_id", partial.data.destinationCityId).eq("is_active", true);
  if (error || !routes?.length) return { ok: false, message: "This destination is not serviceable." };
  const now = new Date().toISOString();
  const { data: rates, error: rateError } = await db.from("rate_cards").select("*")
    .in("route_id", routes.map(r => r.id)).eq("is_published", true).eq("placeholder", false)
    .lte("effective_from", now).or(`effective_to.is.null,effective_to.gt.${now}`)
    .order("version", { ascending: false });
  if (rateError) return { ok: false, message: "Rates could not be loaded." };
  const byRoute = new Map<string, (typeof rates)[number]>();
  for (const rate of rates ?? []) if (!byRoute.has(rate.route_id)) byRoute.set(rate.route_id, rate);
  const options = routes.flatMap(route => {
    const rate = byRoute.get(route.id);
    if (!rate) return [];
    const card: RateCard = {
      currency: rate.currency, basis: rate.basis, baseRate: Number(rate.base_rate), perUnitRate: Number(rate.per_unit_rate),
      routeRateMultiplierBps: rate.route_rate_multiplier_bps, volumetricDivisor: rate.volumetric_divisor,
      fuelSurchargeBps: rate.fuel_surcharge_bps, customsHandlingFee: Number(rate.customs_handling_fee),
      marginBps: rate.margin_bps, minCharge: Number(rate.min_charge),
    };
    const breakdown = calculatePrice({ card, international: route.requires_customs,
      parcels: partial.data.parcels.map(p => ({ actualKg: p.weightKg, lengthCm: p.lengthCm,
        widthCm: p.widthCm, heightCm: p.heightCm, quantity: p.quantity })) });
    return [{ tier: route.service_tier, label: route.service_tier.replaceAll("_", " "),
      amountMinor: breakdown.total, currency: breakdown.currency, breakdown,
      transitDaysMin: route.transit_days_min, transitDaysMax: route.transit_days_max }];
  });
  if (!options.length) return { ok: false, message: "This route's rates are awaiting JMS approval." };
  const { data: cityRows } = await db.from("cities").select("id,country_code").in("id", [partial.data.originCityId, partial.data.destinationCityId]);
  const country = (id: string) => cityRows?.find(c => c.id === id)?.country_code ?? "";
  const session = await getPortalSession();
  const compliance = await bookingCompliance({
    userId: session.kind === "user" ? session.user.id : null,
    forBusiness: Boolean(partial.data.organizationId),
    originCountry: country(partial.data.originCityId), destinationCountry: country(partial.data.destinationCityId),
    routeIds: routes.map(r => r.id), currency: country(partial.data.originCityId) === "GH" ? "GHS" : "NGN", parcels: partial.data.parcels,
  });
  return { ok: true, options, compliance };
}

export async function createBookingCheckout(input: unknown): Promise<
  { ok: true; url: string; amountMinor: number; currency: "NGN" | "GHS" } |
  { ok: false; message: string }
> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: z.prettifyError(parsed.error).split("\n")[0] || "Check the booking details." };
  const session = await getPortalSession();
  if (session.kind !== "user" || !session.user.email) return { ok: false, message: "Sign in with a verified email to book." };
  if (!adminConfigured()) return { ok: false, message: "Booking is not available yet." };
  const booking = parsed.data;
  const db = adminDb();
  const { data: route, error: routeError } = await db.from("routes")
    .select("id,origin_city_id,destination_city_id,service_tier,is_active,requires_customs")
    .eq("origin_city_id", booking.originCityId)
    .eq("destination_city_id", booking.destinationCityId)
    .eq("service_tier", booking.serviceTier).eq("is_active", true).maybeSingle();
  if (routeError || !route) return { ok: false, message: "This route is not open for booking." };
  const { data: cityRows, error: cityError } = await db.from("cities").select("id,country_code").in("id", [booking.originCityId, booking.destinationCityId]);
  if (cityError || cityRows?.length !== 2) return { ok: false, message: "Choose valid origin and destination cities." };
  const origin = cityRows.find(c => c.id === booking.originCityId)!;
  const destination = cityRows.find(c => c.id === booking.destinationCityId)!;
  if (booking.pickupAddress.countryCode !== origin.country_code || booking.deliveryAddress.countryCode !== destination.country_code)
    return { ok: false, message: "Address countries must match the route." };
  if (booking.organizationId) {
    const { data: membership } = await db.from("organization_members")
      .select("role,permissions,organizations!inner(status,kind)")
      .eq("organization_id", booking.organizationId).eq("user_id", session.user.id).maybeSingle();
    const org = membership?.organizations as unknown as { status: string; kind: string } | undefined;
    if (!membership || org?.status !== "approved" || org.kind !== "merchant")
      return { ok: false, message: "This business account is not approved for booking." };
    if (!hasPermission({ role: membership.role, permissions: membership.permissions ?? [] }, "create_shipments"))
      return { ok: false, message: "Ask your account owner for access to create shipments." };
  }
  const compliance = await bookingCompliance({
    userId: session.user.id, forBusiness: Boolean(booking.organizationId),
    originCountry: origin.country_code, destinationCountry: destination.country_code,
    routeIds: [route.id], currency: origin.country_code === "GH" ? "GHS" : "NGN", parcels: booking.parcels,
  });
  if (compliance.international && !booking.dutiesAccepted)
    return { ok: false, message: "Read and accept the duties and taxes notice to continue." };
  if (compliance.kyc.required)
    return { ok: false, message: compliance.kyc.status === "pending"
      ? "Your identity check is still being reviewed. You can pay once JMS approves it."
      : "Shipments of this value abroad need a quick identity check first. Verify your ID under Account → Identity check." };
  const list = await getProhibitedItems();
  for (const parcel of booking.parcels) for (const item of parcel.items) {
    const outcome = screeningOutcome(screenDescription(item.description, list));
    if (outcome !== "clear") return { ok: false, message: outcome === "prohibited"
      ? `“${item.description}” cannot be shipped.` : `“${item.description}” needs a staff review before checkout.` };
  }
  const now = new Date().toISOString();
  const { data: rate, error: rateError } = await db.from("rate_cards").select("*")
    .eq("route_id", route.id).eq("is_published", true).eq("placeholder", false)
    .lte("effective_from", now).or(`effective_to.is.null,effective_to.gt.${now}`)
    .order("version", { ascending: false }).limit(1).maybeSingle();
  if (rateError || !rate) return { ok: false, message: "This route's rate is awaiting approval. Please contact JMS for a booking." };
  const card: RateCard = {
    currency: rate.currency, basis: rate.basis, baseRate: Number(rate.base_rate), perUnitRate: Number(rate.per_unit_rate),
    routeRateMultiplierBps: rate.route_rate_multiplier_bps, volumetricDivisor: rate.volumetric_divisor,
    fuelSurchargeBps: rate.fuel_surcharge_bps, customsHandlingFee: Number(rate.customs_handling_fee),
    marginBps: rate.margin_bps, minCharge: Number(rate.min_charge),
  };
  const breakdown = calculatePrice({ card, international: origin.country_code !== destination.country_code,
    parcels: booking.parcels.map(p => ({ actualKg: p.weightKg, lengthCm: p.lengthCm, widthCm: p.widthCm,
      heightCm: p.heightCm, quantity: p.quantity })) });
  if (!Number.isSafeInteger(breakdown.total) || breakdown.total <= 0)
    return { ok: false, message: "The price could not be calculated." };
  const bookingData = {
    draftId: booking.draftId ?? null,
    handover: booking.handover,
    dutiesAcceptedAt: compliance.international ? new Date().toISOString() : null,
    pickupAddress: booking.pickupAddress, deliveryAddress: booking.deliveryAddress,
    receiverName: booking.deliveryAddress.name, receiverPhone: booking.deliveryAddress.phone,
    receiverEmail: booking.receiverEmail || null,
    parcels: booking.parcels.map(p => ({ quantity: p.quantity, actualGrams: kgToGrams(p.weightKg),
      lengthMm: Math.round(p.lengthCm * 10), widthMm: Math.round(p.widthCm * 10), heightMm: Math.round(p.heightCm * 10),
      items: p.items.map(item => ({ ...item, originCountry: item.originCountry ?? origin.country_code })) })),
  };
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
  const { data: quote, error: quoteError } = await db.from("quotes").insert({ user_id: session.user.id,
    organization_id: booking.organizationId ?? null, route_id: route.id, rate_card_id: rate.id,
    amount_minor: breakdown.total, currency: breakdown.currency, breakdown, booking_data: bookingData,
    expires_at: expiresAt }).select("id").single();
  if (quoteError || !quote) return { ok: false, message: "Could not lock your quote. Please try again." };
  const provider = providerFor(breakdown.currency);
  const reference = `JMS-${crypto.randomUUID()}`;
  const { error: paymentError } = await db.from("payments").insert({ quote_id: quote.id, user_id: session.user.id,
    provider, reference, amount_minor: breakdown.total, currency: breakdown.currency });
  if (paymentError) return { ok: false, message: "Could not start payment. Please try again." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { ok: false, message: "Checkout callback is not configured." };
  try {
    const url = await initializeCheckout({ provider, reference, amountMinor: breakdown.total,
      currency: breakdown.currency, email: session.user.email,
      callbackUrl: new URL(`${booking.organizationId ? "/biz/shipments/return" : "/app/ship/return"}?reference=${encodeURIComponent(reference)}`, siteUrl).toString() });
    return { ok: true, url, amountMinor: breakdown.total, currency: breakdown.currency };
  } catch (error) {
    console.error(JSON.stringify({ level: "error", msg: "checkout_initialization_failed", error: (error as Error).message }));
    return { ok: false, message: (error as Error).message };
  }
}

export async function saveBookingDraft(input: { id?: string; data: unknown }): Promise<{ id: string } | null> {
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured()) return null;
  const data = input.data;
  if (!data || typeof data !== "object" || Array.isArray(data) || JSON.stringify(data).length > 50_000) return null;
  if (await overLimit([limitKey("booking-draft", session.user.id), PUBLIC_FORM_LIMITS.draftsPerUser])) return null;
  const db = adminDb();
  if (input.id && z.uuid().safeParse(input.id).success) {
    const { data: row } = await db.from("booking_drafts").update({ data }).eq("id", input.id)
      .eq("user_id", session.user.id).select("id").maybeSingle();
    return row ? { id: row.id } : null;
  }
  const { data: row } = await db.from("booking_drafts").insert({ user_id: session.user.id, data })
    .select("id").single();
  return row ? { id: row.id } : null;
}
