import "server-only";

type Currency = "NGN" | "GHS";
type Provider = "paystack" | "flutterwave";

export function providerFor(currency: Currency): Provider {
  return currency === "NGN" ? "paystack" : "flutterwave";
}

async function jsonResponse(url: string, init: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(15000) });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error("The payment provider is unavailable. Try again later.");
  return body;
}

export async function initializeCheckout(input: {
  provider: Provider; reference: string; amountMinor: number; currency: Currency;
  email: string; callbackUrl: string;
}): Promise<string> {
  if (input.provider === "paystack") {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) throw new Error("Paystack is not configured.");
    const body = await jsonResponse("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email: input.email, amount: input.amountMinor, currency: input.currency,
        reference: input.reference, callback_url: input.callbackUrl }),
    });
    const url = body?.data?.authorization_url;
    if (body.status !== true || typeof url !== "string" || !url.startsWith("https://")) throw new Error("Payment checkout could not be opened.");
    return url;
  }
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) throw new Error("Flutterwave is not configured.");
  const body = await jsonResponse("https://api.flutterwave.com/v3/payments", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ tx_ref: input.reference, amount: (input.amountMinor / 100).toFixed(2),
      currency: input.currency, redirect_url: input.callbackUrl, customer: { email: input.email } }),
  });
  const url = body?.data?.link;
  if (body.status !== "success" || typeof url !== "string" || !url.startsWith("https://")) throw new Error("Payment checkout could not be opened.");
  return url;
}

export type VerifiedPayment = { reference: string; transactionId: string; amountMinor: number; currency: Currency };

export async function verifyProviderPayment(provider: Provider, reference: string, transactionId?: string): Promise<VerifiedPayment | null> {
  if (provider === "paystack") {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key) throw new Error("Paystack is not configured.");
    const body = await jsonResponse(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    const data = body?.data;
    if (body.status !== true || data?.status !== "success" || data?.reference !== reference) return null;
    if (!Number.isSafeInteger(data.amount) || !["NGN","GHS"].includes(data.currency)) return null;
    return { reference, transactionId: String(data.id), amountMinor: data.amount, currency: data.currency };
  }
  if (!transactionId || !/^\d+$/.test(transactionId)) return null;
  const key = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!key) throw new Error("Flutterwave is not configured.");
  const body = await jsonResponse(`https://api.flutterwave.com/v3/transactions/${transactionId}/verify`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const data = body?.data;
  if (body.status !== "success" || data?.status !== "successful" || data?.tx_ref !== reference) return null;
  const amountMinor = Math.round(Number(data.amount) * 100);
  if (!Number.isSafeInteger(amountMinor) || !["NGN","GHS"].includes(data.currency)) return null;
  return { reference, transactionId: String(data.id), amountMinor, currency: data.currency };
}
