"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buyShipRequestSchema, currencyForCountry } from "@/lib/buyship/schema";
import { screenDescription, screeningOutcome } from "@/lib/screening/screen";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { initializeCheckout, providerFor } from "@/server/payments/providers";
import { getProhibitedItems } from "@/server/screening/repository";
import { consume, limitKey, tooManyMessage } from "@/server/security/rate-limit";

/**
 * Customer side of Buy & Ship. Requests are created with the service role after the
 * session check; the quote comes from JMS staff and payment is verified with the provider
 * (server/payments/confirm.ts) or taken from the wallet in one ledger transaction.
 */
type Result = { ok: true; id?: string; url?: string; message?: string } | { ok: false; message: string };

async function customer() {
  if (!adminConfigured()) return null;
  const session = await getPortalSession();
  return session.kind === "user" ? session.user : null;
}

export async function createBuyShipRequest(input: unknown): Promise<Result> {
  const parsed = buyShipRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the request details." };
  const user = await customer();
  if (!user) return { ok: false, message: "Sign in to request Buy & Ship." };
  const limit = await consume(limitKey("buy-ship", user.id), { max: 10, windowSeconds: 3600 });
  if (!limit.ok) return { ok: false, message: tooManyMessage(limit.retryAfterSeconds) };
  const db = adminDb();
  const { data: city } = await db.from("cities").select("id,name,country_code").eq("id", parsed.data.destinationCityId).maybeSingle();
  const currency = city ? currencyForCountry(city.country_code) : null;
  if (!city || !currency) return { ok: false, message: "Buy & Ship delivers to Nigeria and Ghana for now." };
  const prohibited = await getProhibitedItems();
  for (const item of parsed.data.items)
    if (screeningOutcome(screenDescription(item.description, prohibited)) === "prohibited")
      return { ok: false, message: `“${item.description}” is on the prohibited items list and can't be bought or shipped.` };
  const { data: request, error } = await db
    .from("buy_ship_requests")
    .insert({
      user_id: user.id,
      destination_city_id: city.id,
      delivery_address: { ...parsed.data.address, city: city.name, countryCode: city.country_code },
      currency,
      customer_note: parsed.data.note || null,
    })
    .select("id")
    .single();
  if (error || !request) return { ok: false, message: "Could not save your request. Please try again." };
  const { error: itemsError } = await db.from("buy_ship_items").insert(
    parsed.data.items.map((item, position) => ({
      request_id: request.id,
      product_url: item.productUrl,
      description: item.description,
      options: item.options || null,
      quantity: item.quantity,
      unit_price_minor: item.unitPriceMinor,
      price_currency: item.priceCurrency,
      position,
    })),
  );
  if (itemsError) {
    await db.from("buy_ship_requests").update({ status: "cancelled", cancel_reason: "Items could not be saved" }).eq("id", request.id);
    return { ok: false, message: "Could not save the items. Please try again." };
  }
  await db.from("buy_ship_events").insert({ request_id: request.id, status: "requested", actor_id: user.id });
  revalidatePath("/app/buy-and-ship");
  return { ok: true, id: request.id };
}

export async function payBuyShip(input: unknown): Promise<Result> {
  const parsed = z.object({ id: z.uuid(), method: z.enum(["card", "wallet"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose how to pay." };
  const user = await customer();
  if (!user) return { ok: false, message: "Sign in to pay." };
  const db = adminDb();
  const { data: r } = await db
    .from("buy_ship_requests")
    .select("id,status,currency,total_minor,quote_expires_at,payment_reference,payment_provider,checkout_url,paid_at")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!r) return { ok: false, message: "Request not found." };
  if (r.paid_at) return { ok: true, message: "Already paid." };
  if (r.status !== "quoted" || !r.total_minor) return { ok: false, message: "There is no quote to pay yet." };
  if (new Date(r.quote_expires_at).getTime() <= Date.now() && !r.payment_reference)
    return { ok: false, message: "This quote has expired. Contact support for a fresh quote." };
  if (parsed.data.method === "wallet") {
    const { data, error } = await db.rpc("pay_buy_ship_from_wallet", { p_id: r.id, p_user: user.id });
    if (error) return { ok: false, message: "Payment failed. Nothing was charged." };
    const messages: Record<string, string> = {
      insufficient_funds: "Your JMS wallet balance is too low for this quote.",
      expired: "This quote has expired.",
      checkout_started: "You've already opened a card checkout for this quote. Finish paying there.",
      not_payable: "This quote can't be paid now.",
    };
    if (data !== "paid" && data !== "already_paid") return { ok: false, message: messages[data as string] ?? "Payment failed." };
    revalidatePath(`/app/buy-and-ship/${r.id}`);
    return { ok: true, message: "Paid from your wallet. We'll place the order." };
  }
  if (r.payment_reference && r.checkout_url) return { ok: true, url: r.checkout_url };
  if (!user.email) return { ok: false, message: "Add an email address to pay online." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { ok: false, message: "Checkout callback is not configured." };
  const currency = r.currency as "NGN" | "GHS";
  const provider = providerFor(currency);
  const reference = `JMSBUY-${crypto.randomUUID()}`;
  // Claim the reference first; a concurrent request that loses the race reuses the winner's checkout.
  const { data: claimed } = await db
    .from("buy_ship_requests")
    .update({ payment_reference: reference, payment_provider: provider })
    .eq("id", r.id)
    .is("payment_reference", null)
    .select("id");
  if (!claimed?.length) return { ok: false, message: "A checkout is already open. Refresh and try again." };
  try {
    const url = await initializeCheckout({
      provider,
      reference,
      amountMinor: Number(r.total_minor),
      currency,
      email: user.email,
      callbackUrl: new URL(`/app/buy-and-ship/${r.id}?reference=${encodeURIComponent(reference)}`, siteUrl).toString(),
    });
    await db.from("buy_ship_requests").update({ checkout_url: url }).eq("id", r.id);
    return { ok: true, url };
  } catch (e) {
    // Checkout never opened, so nothing can be paid against this reference: release it.
    await db.from("buy_ship_requests").update({ payment_reference: null, payment_provider: null }).eq("id", r.id).eq("payment_reference", reference);
    return { ok: false, message: (e as Error).message };
  }
}

export async function cancelBuyShipRequest(input: unknown): Promise<Result> {
  const parsed = z.object({ id: z.uuid(), reason: z.string().trim().min(3).max(500) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Tell us why you're cancelling." };
  const user = await customer();
  if (!user) return { ok: false, message: "Sign in first." };
  const db = adminDb();
  const { data: r } = await db
    .from("buy_ship_requests")
    .select("id,status,payment_reference")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!r) return { ok: false, message: "Request not found." };
  if (!["requested", "quoted"].includes(r.status) || r.payment_reference)
    return { ok: false, message: "This request can no longer be cancelled here. Contact support." };
  const { data, error } = await db.rpc("cancel_buy_ship_request", { p_id: r.id, p_reason: parsed.data.reason, p_actor: user.id });
  if (error || data === "not_cancellable") return { ok: false, message: "Could not cancel this request." };
  revalidatePath(`/app/buy-and-ship/${r.id}`);
  return { ok: true, message: "Request cancelled." };
}
