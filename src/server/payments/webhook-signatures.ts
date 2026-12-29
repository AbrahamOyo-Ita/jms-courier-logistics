import { createHmac, timingSafeEqual } from "node:crypto";

function equalsHex(expected: Buffer, actual: string | null): boolean {
  if (!actual || !/^[0-9a-f]{128}$/i.test(actual)) return false;
  const value = Buffer.from(actual, "hex");
  return value.length === expected.length && timingSafeEqual(expected, value);
}

export function validPaystackSignature(raw: Buffer, headers: Headers, now = Math.floor(Date.now() / 1000)) {
  const modern = headers.get("paystack-signature");
  if (modern) {
    const secret = process.env.PAYSTACK_WEBHOOK_SECRET;
    if (!secret) return false;
    const parts = modern.split(",").map(s => s.trim());
    const timestamp = parts.find(s => s.startsWith("t="))?.slice(2);
    if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300) return false;
    const expected = createHmac("sha512", secret).update(`${timestamp}.`).update(raw).digest();
    return parts.filter(s => s.startsWith("v1=")).some(part => {
      const signature = part.slice(3).split(":", 2)[1];
      return equalsHex(expected, signature ?? null);
    });
  }
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) return false;
  return equalsHex(createHmac("sha512", key).update(raw).digest(), headers.get("x-paystack-signature"));
}

export function validFlutterwaveSignature(headers: Headers) {
  const secret = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  const supplied = headers.get("verif-hash");
  if (!secret || !supplied) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}
