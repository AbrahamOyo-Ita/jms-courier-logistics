"use server";

import { z } from "zod";
import { getPortalSession } from "@/server/auth/session";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { initializeCheckout, providerFor } from "@/server/payments/providers";

/**
 * The customer pays the balance left after hub re-weighing. The amount comes from the
 * stored charge, never from the client; the payment is confirmed on return and by webhook.
 */
export async function payBalanceCharge(input: unknown): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const parsed = z.object({ chargeId: z.uuid(), basePath: z.enum(["/app", "/biz"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "This payment request is not valid." };
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured()) return { ok: false, message: "Sign in to pay this balance." };
  if (!session.user.email) return { ok: false, message: "Add an email address to your account to pay online." };
  const db = adminDb();
  const { data: charge } = await db.from("balance_charges")
    .select("id,shipment_id,reference,amount_minor,currency,status,checkout_url")
    .eq("id", parsed.data.chargeId).eq("user_id", session.user.id).maybeSingle();
  if (!charge || charge.status !== "pending") return { ok: false, message: "This balance has already been settled." };
  // Providers refuse a reused reference, so a second click reopens the same checkout.
  if (typeof charge.checkout_url === "string" && charge.checkout_url.startsWith("https://"))
    return { ok: true, url: charge.checkout_url };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { ok: false, message: "Checkout callback is not configured." };
  const callbackUrl = new URL(
    `${parsed.data.basePath}/shipments/${charge.shipment_id}?balance=${encodeURIComponent(charge.reference)}`, siteUrl,
  ).toString();
  try {
    const url = await initializeCheckout({
      provider: providerFor(charge.currency as "NGN" | "GHS"), reference: charge.reference,
      amountMinor: Number(charge.amount_minor), currency: charge.currency as "NGN" | "GHS",
      email: session.user.email, callbackUrl,
    });
    await db.from("balance_charges").update({ checkout_url: url }).eq("id", charge.id).eq("status", "pending");
    return { ok: true, url };
  } catch (error) {
    console.error(JSON.stringify({ level: "error", msg: "balance_checkout_failed", error: (error as Error).message }));
    return { ok: false, message: (error as Error).message };
  }
}
