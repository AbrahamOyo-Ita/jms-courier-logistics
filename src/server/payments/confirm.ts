import "server-only";

import { adminDb } from "@/server/db";
import { providerFor, verifyProviderPayment } from "./providers";
import { noticeUser } from "@/server/notifications/notice";

export const BALANCE_REFERENCE = /^JMSADJ-[0-9a-f-]{36}$/;
export const TOPUP_REFERENCE = /^JMSTOP-[0-9a-f-]{36}$/;
export const BATCH_REFERENCE = /^JMSBAT-[0-9a-f-]{36}$/;
export const CREDIT_INVOICE_REFERENCE = /^JMSCINV-[0-9a-f-]{36}$/;
export const BUYSHIP_REFERENCE = /^JMSBUY-[0-9a-f-]{36}$/;

/** Never trusts callback or webhook amounts. The provider verify API is authoritative. */
export async function confirmProviderPayment(reference: string, transactionId?: string) {
  if (BALANCE_REFERENCE.test(reference)) return confirmBalanceCharge(reference, transactionId);
  if (TOPUP_REFERENCE.test(reference)) return (await confirmWalletTopup(reference, transactionId)) ? reference : null;
  if (BATCH_REFERENCE.test(reference)) return (await confirmBatchPayment(reference, transactionId)) ? reference : null;
  if (CREDIT_INVOICE_REFERENCE.test(reference))
    return (await confirmCreditInvoicePayment(reference, transactionId)) ? reference : null;
  if (BUYSHIP_REFERENCE.test(reference)) return (await confirmBuyShipPayment(reference, transactionId)) ? reference : null;
  if (!/^JMS-[0-9a-f-]{36}$/.test(reference)) return null;
  const db = adminDb();
  const { data: payment, error } = await db.from("payments")
    .select("id,provider,reference,amount_minor,currency,shipment_id,status")
    .eq("reference", reference).maybeSingle();
  if (error || !payment) return null;
  if (payment.shipment_id) return payment.shipment_id as string;
  if (payment.provider !== "paystack" && payment.provider !== "flutterwave") return null;
  const verified = await verifyProviderPayment(payment.provider, reference, transactionId);
  if (!verified || verified.amountMinor !== Number(payment.amount_minor) || verified.currency !== payment.currency)
    return null;
  const { data: shipmentId, error: finalizeError } = await db.rpc("finalize_verified_payment", {
    p_payment_id: payment.id, p_provider_transaction_id: verified.transactionId,
    p_amount_minor: verified.amountMinor, p_currency: verified.currency,
  });
  if (finalizeError) {
    console.error(JSON.stringify({ level: "error", msg: "payment_finalize_failed", code: finalizeError.code, paymentId: payment.id }));
    return null;
  }
  return shipmentId as string;
}

/**
 * A balance charge after hub re-weighing (reference JMSADJ-…). Same rule: verify with the
 * provider, then mark paid only for the exact amount and currency. Returns the shipment id.
 */
export async function confirmBalanceCharge(reference: string, transactionId?: string) {
  if (!BALANCE_REFERENCE.test(reference)) return null;
  const db = adminDb();
  const { data: charge } = await db.from("balance_charges")
    .select("id,shipment_id,amount_minor,currency,status").eq("reference", reference).maybeSingle();
  if (!charge) return null;
  if (charge.status === "paid") return charge.shipment_id as string;
  if (charge.status !== "pending") return null;
  const provider = providerFor(charge.currency as "NGN" | "GHS");
  const verified = await verifyProviderPayment(provider, reference, transactionId);
  if (!verified || verified.amountMinor !== Number(charge.amount_minor) || verified.currency !== charge.currency) return null;
  const { data: ok, error } = await db.rpc("mark_balance_charge_paid", {
    p_charge_id: charge.id, p_provider: provider, p_provider_transaction_id: verified.transactionId,
    p_amount_minor: verified.amountMinor, p_currency: verified.currency,
  });
  if (error || ok !== true) {
    console.error(JSON.stringify({ level: "error", msg: "balance_charge_mark_failed", code: error?.code, chargeId: charge.id }));
    return null;
  }
  return charge.shipment_id as string;
}

type Verifiable = { amount_minor: number | string; currency: string };
async function verifyExact(reference: string, row: Verifiable, transactionId?: string, provider?: string | null) {
  const p = (provider === "paystack" || provider === "flutterwave" ? provider : providerFor(row.currency as "NGN" | "GHS"));
  const verified = await verifyProviderPayment(p, reference, transactionId);
  if (!verified || verified.amountMinor !== Number(row.amount_minor) || verified.currency !== row.currency) return null;
  return { ...verified, provider: p };
}

function logFailure(msg: string, code: string | undefined, reference: string) {
  console.error(JSON.stringify({ level: "error", msg, code, reference }));
}

/** Wallet top-up (JMSTOP-…): credits the wallet balance on the ledger once. */
export async function confirmWalletTopup(reference: string, transactionId?: string): Promise<boolean> {
  if (!TOPUP_REFERENCE.test(reference)) return false;
  const db = adminDb();
  const { data: topup } = await db.from("wallet_topups")
    .select("id,provider,amount_minor,currency,status").eq("reference", reference).maybeSingle();
  if (!topup) return false;
  if (topup.status === "verified") return true;
  const verified = await verifyExact(reference, topup, transactionId, topup.provider);
  if (!verified) return false;
  const { error } = await db.rpc("finalize_wallet_topup", {
    p_reference: reference, p_provider_transaction_id: verified.transactionId,
    p_amount_minor: verified.amountMinor, p_currency: verified.currency,
  });
  if (error) { logFailure("wallet_topup_finalize_failed", error.code, reference); return false; }
  return true;
}

/** Bulk booking paid once by card (JMSBAT-…): books every row. */
export async function confirmBatchPayment(reference: string, transactionId?: string): Promise<boolean> {
  if (!BATCH_REFERENCE.test(reference)) return false;
  const db = adminDb();
  const { data: batch } = await db.from("booking_batches")
    .select("id,provider,total_minor,currency,status,payment_method").eq("reference", reference).maybeSingle();
  if (!batch || batch.payment_method !== "card") return false;
  if (batch.status === "paid") return true;
  const verified = await verifyExact(reference, { amount_minor: batch.total_minor, currency: batch.currency },
    transactionId, batch.provider);
  if (!verified) return false;
  const { error } = await db.rpc("finalize_batch_payment", {
    p_reference: reference, p_provider_transaction_id: verified.transactionId,
    p_amount_minor: verified.amountMinor, p_currency: verified.currency,
  });
  if (error) { logFailure("batch_finalize_failed", error.code, reference); return false; }
  return true;
}

/** Monthly credit invoice paid by card (JMSCINV-…). */
export async function confirmCreditInvoicePayment(reference: string, transactionId?: string): Promise<boolean> {
  if (!CREDIT_INVOICE_REFERENCE.test(reference)) return false;
  const db = adminDb();
  const { data: invoice } = await db.from("credit_invoices")
    .select("id,total_minor,currency,status").eq("payment_reference", reference).maybeSingle();
  if (!invoice) return false;
  if (invoice.status === "paid") return true;
  const verified = await verifyExact(reference, { amount_minor: invoice.total_minor, currency: invoice.currency }, transactionId);
  if (!verified) return false;
  const { error } = await db.rpc("settle_credit_invoice", {
    p_invoice_id: invoice.id, p_method: verified.provider, p_provider_transaction_id: verified.transactionId,
    p_amount_minor: verified.amountMinor, p_currency: verified.currency,
  });
  if (error) { logFailure("credit_invoice_settle_failed", error.code, reference); return false; }
  return true;
}

/** Buy & Ship quote paid by card (JMSBUY-…): holds the money on the ledger once. */
export async function confirmBuyShipPayment(reference: string, transactionId?: string): Promise<boolean> {
  if (!BUYSHIP_REFERENCE.test(reference)) return false;
  const db = adminDb();
  const { data: request } = await db.from("buy_ship_requests")
    .select("id,user_id,reference,payment_provider,total_minor,currency,paid_at").eq("payment_reference", reference).maybeSingle();
  if (!request || !request.total_minor) return false;
  if (request.paid_at) return true;
  if (request.payment_provider !== "paystack" && request.payment_provider !== "flutterwave") return false;
  const verified = await verifyExact(reference, { amount_minor: request.total_minor, currency: request.currency },
    transactionId, request.payment_provider);
  if (!verified) return false;
  const { error } = await db.rpc("finalize_buy_ship_payment", {
    p_reference: reference, p_provider_transaction_id: verified.transactionId,
    p_amount_minor: verified.amountMinor, p_currency: verified.currency,
  });
  if (error) { logFailure("buy_ship_finalize_failed", error.code, reference); return false; }
  await noticeUser({ userId: request.user_id, sourceKey: `buyship:${request.id}:paid`, title: `${request.reference}: payment received`,
    body: "We're placing your order with the store and will update you at each step.", href: `/app/buy-and-ship/${request.id}` });
  return true;
}
