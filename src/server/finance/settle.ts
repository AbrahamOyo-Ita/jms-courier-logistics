import "server-only";

import { isCounterMethod } from "@/lib/payments/counter";
import { adminDb } from "@/server/db";
import { createProviderRefund, fetchProviderRefund } from "@/server/payments/refunds";

/**
 * Refunds back to the customer's card or account. Written in two steps so a retry can
 * never pay twice: the refund is claimed first (requested → processing), then the
 * provider is called, then the provider's answer (or a later webhook) finishes it.
 * Rider and partner payouts live in src/server/phase6/payouts.ts.
 */

const log = (msg: string, extra: Record<string, unknown>) =>
  console.error(JSON.stringify({ level: "error", msg, ...extra }));

export type SettleResult = { ok: true; status: string; message?: string } | { ok: false; message: string };

/** Send an approved refund to the provider. Only a refund still 'requested' is sent. */
export async function executeRefund(refundId: string): Promise<SettleResult> {
  const db = adminDb();
  const { data: refund } = await db.from("refunds")
    .select("id,payment_id,amount_minor,currency,status").eq("id", refundId).maybeSingle();
  if (!refund) return { ok: false, message: "Refund not found." };
  if (refund.status !== "requested") return { ok: false, message: `This refund is already ${refund.status}.` };
  const { data: payment } = await db.from("payments")
    .select("provider,reference,provider_transaction_id,status").eq("id", refund.payment_id).single();
  if (payment && payment.status !== "verified") return { ok: false, message: "The original payment is not in a refundable state." };
  // Taken by hand at a counter, so handed back by hand: approving records that it was.
  if (isCounterMethod(payment?.provider)) return applyRefundState(refund.id, "", "completed");
  if (!payment || (payment.provider !== "paystack" && payment.provider !== "flutterwave"))
    return { ok: false, message: "This payment was not made by card or bank, so it must be settled manually." };

  // Claim it. If another request got here first, nothing is updated and we stop.
  const { data: claimed } = await db.from("refunds").update({ status: "processing", updated_at: new Date().toISOString() })
    .eq("id", refund.id).eq("status", "requested").select("id").maybeSingle();
  if (!claimed) return { ok: false, message: "This refund is already being processed." };

  let outcome: Awaited<ReturnType<typeof createProviderRefund>>;
  try {
    outcome = await createProviderRefund({
      provider: payment.provider,
      transaction: payment.provider === "paystack" ? payment.reference : String(payment.provider_transaction_id ?? ""),
      amountMinor: Number(refund.amount_minor),
      currency: refund.currency as "NGN" | "GHS",
    });
  } catch (error) {
    // The request may or may not have reached the provider: keep it 'processing' so it is
    // never sent twice, and let finance check it on the provider dashboard.
    log("refund_provider_unreachable", { refundId, error: (error as Error).message });
    return { ok: true, status: "processing", message: "The provider did not answer. Check this refund on the provider dashboard before retrying." };
  }
  if (!outcome.ok) {
    // A clear rejection: nothing was created at the provider, so it can be tried again.
    await db.from("refunds").update({ status: "requested" }).eq("id", refund.id).eq("status", "processing");
    return { ok: false, message: outcome.message };
  }
  await db.from("refunds").update({ provider_refund_id: outcome.providerRefundId }).eq("id", refund.id);
  return applyRefundState(refund.id, outcome.providerRefundId, outcome.state);
}

async function applyRefundState(refundId: string, providerRefundId: string, state: "completed" | "processing" | "failed"): Promise<SettleResult> {
  const db = adminDb();
  if (state === "completed") {
    const { error } = await db.rpc("complete_refund", { p_refund_id: refundId, p_provider_refund_id: providerRefundId });
    if (error) { log("refund_complete_failed", { refundId, code: error.code }); return { ok: false, message: "Could not record the completed refund." }; }
    return { ok: true, status: "completed" };
  }
  if (state === "failed") {
    await db.from("refunds").update({ status: "failed" }).eq("id", refundId).in("status", ["processing", "requested"]);
    return { ok: true, status: "failed", message: "The provider reported the refund as failed." };
  }
  return { ok: true, status: "processing" };
}

/** Ask the provider for the latest state of a refund already sent. */
export async function refreshRefund(refundId: string): Promise<SettleResult> {
  const db = adminDb();
  const { data: refund } = await db.from("refunds").select("id,status,provider_refund_id,payment_id").eq("id", refundId).maybeSingle();
  if (!refund) return { ok: false, message: "Refund not found." };
  if (refund.status !== "processing") return { ok: true, status: refund.status };
  if (!refund.provider_refund_id) return { ok: false, message: "No provider refund id yet. Check the provider dashboard." };
  const { data: payment } = await db.from("payments").select("provider").eq("id", refund.payment_id).single();
  if (payment?.provider !== "paystack" && payment?.provider !== "flutterwave") return { ok: false, message: "Unknown provider." };
  const outcome = await fetchProviderRefund(payment.provider, refund.provider_refund_id).catch(() => null);
  if (!outcome?.ok) return { ok: false, message: outcome?.message ?? "The provider did not answer." };
  return applyRefundState(refund.id, refund.provider_refund_id, outcome.state);
}

/** Webhook entry: find our refund by the provider's refund id and re-check with the provider. */
export async function refreshRefundByProviderId(providerRefundId: string) {
  const { data } = await adminDb().from("refunds").select("id").eq("provider_refund_id", providerRefundId).maybeSingle();
  return data ? refreshRefund(data.id) : null;
}
