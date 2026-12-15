import "server-only";

import { adminDb } from "@/server/db";

type TransferStatus = "success" | "failed" | "reversed" | "pending" | "otp";
type PaystackResponse<T> = { status: boolean; data?: T; message?: string };
const base = "https://api.paystack.co";

async function paystack<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("Paystack transfer key is not configured.");
  const response = await fetch(`${base}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const payload = (await response.json()) as PaystackResponse<T>;
  if (!response.ok || !payload.status || !payload.data)
    throw new Error(payload.message || "Paystack transfer request failed.");
  return payload.data;
}

export async function verifyPartnerTransfer(
  reference: string,
): Promise<{ status: TransferStatus; amount: number; currency: string; reference: string; transferCode?: string }> {
  const data = await paystack<{
    status: TransferStatus;
    amount: number;
    currency: string;
    reference: string;
    transfer_code?: string;
  }>(`/transfer/verify/${encodeURIComponent(reference)}`);
  return {
    status: data.status,
    amount: data.amount,
    currency: data.currency,
    reference: data.reference,
    transferCode: data.transfer_code,
  };
}

export async function initiatePartnerTransfer(requestId: string): Promise<{ status: string; reference: string }> {
  const db = adminDb();
  const { data: request } = await db
    .from("partner_payout_requests")
    .select("id,rider_id,partner_org_id,amount_minor,currency,status,provider_reference,recipient_code")
    .eq("id", requestId)
    .single();
  if (!request || !["requested", "processing"].includes(request.status))
    throw new Error("Payout request is unavailable.");
  if (!process.env.PAYSTACK_SECRET_KEY) throw new Error("Paystack transfers are not configured.");
  const reference = request.provider_reference ?? `jms_payout_${request.id}`;
  if (request.status === "requested") {
    const { data: claimed, error } = await db
      .from("partner_payout_requests")
      .update({ status: "processing", provider_reference: reference, last_error: null })
      .eq("id", request.id)
      .eq("status", "requested")
      .select("id")
      .maybeSingle();
    if (error || !claimed) throw new Error("This payout was claimed by another request.");
  }
  try {
    if (request.provider_reference) {
      try {
        const current = await verifyPartnerTransfer(reference);
        if (
          current.reference === reference &&
          current.amount === Number(request.amount_minor) &&
          current.currency === request.currency
        ) {
          if (["success", "failed", "reversed"].includes(current.status)) await confirmPartnerTransfer(reference);
          return { status: current.status, reference };
        }
      } catch {
        /* no conclusive provider result; retry the same reference */
      }
    }
    let recipient = request.recipient_code;
    if (!recipient) {
      const application = request.rider_id
        ? await db
            .from("rider_applications")
            .select("payout_bank_code,payout_account_number,payout_account_name,payout_verified_at")
            .eq("user_id", request.rider_id)
            .single()
        : await db
            .from("partner_applications")
            .select("payout_bank_code,payout_account_number,payout_account_name,payout_verified_at")
            .eq("organization_id", request.partner_org_id!)
            .single();
      const bank = application.data;
      if (
        !bank?.payout_verified_at ||
        !bank.payout_bank_code ||
        !bank.payout_account_number ||
        !bank.payout_account_name
      )
        throw new Error("Beneficiary bank account is not verified.");
      const result = await paystack<{ recipient_code: string }>("/transferrecipient", {
        type: request.currency === "GHS" ? "ghipss" : "nuban",
        name: bank.payout_account_name,
        account_number: bank.payout_account_number,
        bank_code: bank.payout_bank_code,
        currency: request.currency,
      });
      recipient = result.recipient_code;
      await db.from("partner_payout_requests").update({ recipient_code: recipient }).eq("id", request.id);
    }
    const transfer = await paystack<{ status: string; reference: string; transfer_code?: string }>("/transfer", {
      source: "balance",
      amount: Number(request.amount_minor),
      recipient,
      reference,
      reason: "JMS completed job earnings",
    });
    if (transfer.reference !== reference) throw new Error("Provider transfer reference mismatch.");
    await db
      .from("partner_payout_requests")
      .update({ transfer_code: transfer.transfer_code ?? null, last_error: null })
      .eq("id", request.id)
      .eq("status", "processing");
    return { status: transfer.status, reference };
  } catch (error) {
    await db
      .from("partner_payout_requests")
      .update({ last_error: (error as Error).message.slice(0, 300) })
      .eq("id", request.id)
      .eq("status", "processing");
    throw error;
  }
}

export async function confirmPartnerTransfer(reference: string) {
  const db = adminDb();
  const { data: request } = await db
    .from("partner_payout_requests")
    .select("id,amount_minor,currency,status")
    .eq("provider_reference", reference)
    .maybeSingle();
  if (!request) return false;
  const verified = await verifyPartnerTransfer(reference);
  if (
    verified.reference !== reference ||
    verified.amount !== Number(request.amount_minor) ||
    verified.currency !== request.currency
  )
    throw new Error("Provider transfer mismatch.");
  const next =
    verified.status === "success"
      ? "paid"
      : verified.status === "failed"
        ? "rejected"
        : verified.status === "reversed"
          ? "reversed"
          : null;
  if (!next) return true;
  if (request.status === next) return true;
  const allowed = next === "reversed" ? ["processing", "paid"] : ["processing"];
  const { error } = await db
    .from("partner_payout_requests")
    .update({
      status: next,
      decided_at: new Date().toISOString(),
      transfer_code: verified.transferCode ?? null,
      last_error: null,
    })
    .eq("id", request.id)
    .in("status", allowed);
  if (error) throw error;
  return true;
}
