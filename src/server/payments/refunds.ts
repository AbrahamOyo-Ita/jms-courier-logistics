import "server-only";

/**
 * Provider refunds (Phase 5 finance). Amounts are minor units; Flutterwave takes major
 * units, so the conversion happens only at that edge. The provider's answer decides the
 * status: nothing is marked refunded until the provider says it is processed.
 */

export type RefundOutcome =
  | { ok: true; providerRefundId: string; state: "completed" | "processing" | "failed" }
  | { ok: false; message: string; unavailable?: boolean };

async function call(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { ok: res.ok, body };
}

/** Paystack: processed → completed; failed → failed; pending/processing/needs-attention → processing. */
export function paystackRefundState(status: unknown): "completed" | "processing" | "failed" {
  if (status === "processed") return "completed";
  if (status === "failed") return "failed";
  return "processing";
}

/** Flutterwave: completed → completed; failed → failed; everything else → processing. */
export function flutterwaveRefundState(status: unknown): "completed" | "processing" | "failed" {
  const s = String(status ?? "").toLowerCase();
  if (s === "completed" || s === "completed-mpgs" || s === "successful") return "completed";
  if (s === "failed") return "failed";
  return "processing";
}

export async function createProviderRefund(input: {
  provider: "paystack" | "flutterwave";
  /** Paystack: the transaction reference. Flutterwave: the numeric transaction id. */
  transaction: string;
  amountMinor: number;
  currency: "NGN" | "GHS";
}): Promise<RefundOutcome> {
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) return { ok: false, message: "Invalid amount." };
  if (input.provider === "paystack") {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) return { ok: false, unavailable: true, message: "Paystack is not configured." };
    const { ok, body } = await call("https://api.paystack.co/refund", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ transaction: input.transaction, amount: input.amountMinor, currency: input.currency }),
    });
    const data = body?.data as Record<string, unknown> | undefined;
    if (!ok || body?.status !== true || data?.id == null)
      return { ok: false, message: String(body?.message ?? "Paystack did not accept the refund.") };
    return { ok: true, providerRefundId: String(data.id), state: paystackRefundState(data.status) };
  }
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) return { ok: false, unavailable: true, message: "Flutterwave is not configured." };
  if (!/^\d+$/.test(input.transaction)) return { ok: false, message: "Missing Flutterwave transaction id." };
  const { ok, body } = await call(`https://api.flutterwave.com/v3/transactions/${input.transaction}/refund`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: (input.amountMinor / 100).toFixed(2) }),
  });
  const data = body?.data as Record<string, unknown> | undefined;
  if (!ok || body?.status !== "success" || data?.id == null)
    return { ok: false, message: String(body?.message ?? "Flutterwave did not accept the refund.") };
  return { ok: true, providerRefundId: String(data.id), state: flutterwaveRefundState(data.status) };
}

export async function fetchProviderRefund(
  provider: "paystack" | "flutterwave",
  providerRefundId: string,
): Promise<RefundOutcome> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(providerRefundId)) return { ok: false, message: "Invalid refund id." };
  if (provider === "paystack") {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) return { ok: false, unavailable: true, message: "Paystack is not configured." };
    const { ok, body } = await call(`https://api.paystack.co/refund/${providerRefundId}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const data = body?.data as Record<string, unknown> | undefined;
    if (!ok || body?.status !== true || !data) return { ok: false, message: "Could not fetch the refund from Paystack." };
    return { ok: true, providerRefundId, state: paystackRefundState(data.status) };
  }
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) return { ok: false, unavailable: true, message: "Flutterwave is not configured." };
  const { ok, body } = await call(`https://api.flutterwave.com/v3/refunds/${providerRefundId}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const data = body?.data as Record<string, unknown> | undefined;
  if (!ok || body?.status !== "success" || !data) return { ok: false, message: "Could not fetch the refund from Flutterwave." };
  return { ok: true, providerRefundId, state: flutterwaveRefundState(data.status) };
}
