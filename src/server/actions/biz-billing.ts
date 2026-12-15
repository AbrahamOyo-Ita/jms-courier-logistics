"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminDb } from "@/server/db";
import { requireMerchant } from "@/server/merchant/context";
import { initializeCheckout, providerFor } from "@/server/payments/providers";

/**
 * Business wallet top-ups (Paystack for NGN, Flutterwave for GHS) and post-paid credit
 * invoices. Amounts are integer minor units; the provider verify API decides what was
 * paid (server/payments/confirm.ts), never the browser.
 */
type Checkout = { ok: true; url?: string; message?: string } | { ok: false; message: string };

export async function topUpWallet(input: unknown): Promise<Checkout> {
  const parsed = z
    .object({ amountMinor: z.number().int().min(100_00).max(100_000_000_00) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Top up at least 100.00." };
  const access = await requireMerchant("view_billing");
  if (!access.ok) return access;
  const { ctx } = access;
  if (!ctx.email) return { ok: false, message: "Add an email address to pay online." };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { ok: false, message: "Checkout callback is not configured." };
  const reference = `JMSTOP-${crypto.randomUUID()}`;
  const provider = providerFor(ctx.currency);
  const db = adminDb();
  const { data: topup, error } = await db
    .from("wallet_topups")
    .insert({
      organization_id: ctx.org.id,
      requested_by: ctx.userId,
      provider,
      reference,
      amount_minor: parsed.data.amountMinor,
      currency: ctx.currency,
    })
    .select("id")
    .single();
  if (error || !topup) return { ok: false, message: "Could not start the top-up." };
  try {
    const url = await initializeCheckout({
      provider,
      reference,
      amountMinor: parsed.data.amountMinor,
      currency: ctx.currency,
      email: ctx.email,
      callbackUrl: new URL(`/biz/wallet?topup=${encodeURIComponent(reference)}`, siteUrl).toString(),
    });
    await db.from("wallet_topups").update({ checkout_url: url }).eq("id", topup.id);
    return { ok: true, url };
  } catch (e) {
    await db.from("wallet_topups").update({ status: "failed" }).eq("id", topup.id);
    return { ok: false, message: (e as Error).message };
  }
}

export async function payCreditInvoice(input: unknown): Promise<Checkout> {
  const parsed = z.object({ invoiceId: z.uuid(), method: z.enum(["wallet", "card"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose how to pay this invoice." };
  const access = await requireMerchant("view_billing");
  if (!access.ok) return access;
  const { ctx } = access;
  const db = adminDb();
  const { data: invoice } = await db
    .from("credit_invoices")
    .select("id,number,total_minor,currency,status,payment_reference,checkout_url")
    .eq("id", parsed.data.invoiceId)
    .eq("organization_id", ctx.org.id)
    .maybeSingle();
  if (!invoice || invoice.status !== "issued") return { ok: false, message: "This invoice is already settled." };
  if (parsed.data.method === "wallet") {
    const { error } = await db.rpc("settle_credit_invoice", {
      p_invoice_id: invoice.id,
      p_method: "wallet",
      p_provider_transaction_id: null,
      p_amount_minor: Number(invoice.total_minor),
      p_currency: invoice.currency,
    });
    if (error)
      return {
        ok: false,
        message: error.message?.includes("Insufficient")
          ? "Your wallet balance is too low. Top up first or pay by card."
          : "The invoice could not be paid.",
      };
    revalidatePath("/biz/wallet");
    return { ok: true, message: `${invoice.number} paid from your wallet.` };
  }
  if (!ctx.email) return { ok: false, message: "Add an email address to pay online." };
  if (typeof invoice.checkout_url === "string" && invoice.checkout_url.startsWith("https://"))
    return { ok: true, url: invoice.checkout_url };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { ok: false, message: "Checkout callback is not configured." };
  const reference = invoice.payment_reference ?? `JMSCINV-${crypto.randomUUID()}`;
  if (!invoice.payment_reference) {
    const { error } = await db
      .from("credit_invoices")
      .update({ payment_reference: reference })
      .eq("id", invoice.id)
      .is("payment_reference", null);
    if (error) return { ok: false, message: "Could not start the payment." };
  }
  try {
    const url = await initializeCheckout({
      provider: providerFor(invoice.currency as "NGN" | "GHS"),
      reference,
      amountMinor: Number(invoice.total_minor),
      currency: invoice.currency as "NGN" | "GHS",
      email: ctx.email,
      callbackUrl: new URL(`/biz/wallet?invoice=${encodeURIComponent(reference)}`, siteUrl).toString(),
    });
    await db.from("credit_invoices").update({ checkout_url: url }).eq("id", invoice.id);
    return { ok: true, url };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}
