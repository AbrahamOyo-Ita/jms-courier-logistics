import { NextResponse } from "next/server";

import { verifyStandardWebhook } from "@/server/sms/standard-webhooks";
import { otpMessage, sendSms } from "@/server/sms/providers";

/**
 * Supabase Auth "Send SMS" hook (Phase 2 rule 1). Supabase calls this with the OTP
 * instead of its built-in SMS provider; we deliver it through Termii (Nigeria) with
 * Twilio as fallback. Configure in Supabase: Authentication → Hooks → Send SMS →
 * HTTPS, URL https://<site>/api/hooks/send-sms, secret = SUPABASE_SMS_HOOK_SECRET.
 */
export const runtime = "nodejs";

type HookPayload = { user?: { phone?: string }; sms?: { otp?: string } };

const fail = (http_code: number, message: string) =>
  NextResponse.json({ error: { http_code, message } }, { status: http_code });

export async function POST(req: Request) {
  const secret = process.env.SUPABASE_SMS_HOOK_SECRET;
  if (!secret) return fail(503, "SMS hook is not configured");

  const body = await req.text();
  const valid = verifyStandardWebhook({
    secret,
    id: req.headers.get("webhook-id"),
    timestamp: req.headers.get("webhook-timestamp"),
    signature: req.headers.get("webhook-signature"),
    body,
  });
  if (!valid) return fail(401, "Invalid signature");

  let payload: HookPayload;
  try {
    payload = JSON.parse(body) as HookPayload;
  } catch {
    return fail(400, "Invalid JSON");
  }
  const phone = payload.user?.phone ? `+${payload.user.phone.replace(/^\+/, "")}` : null;
  const otp = payload.sms?.otp;
  if (!phone || !/^\+[1-9]\d{7,14}$/.test(phone) || !otp || !/^\d{4,10}$/.test(otp)) {
    return fail(400, "Missing phone or code");
  }

  const result = await sendSms(phone, otpMessage(otp));
  if (!result.ok) {
    console.error(
      JSON.stringify({ level: "error", msg: "otp_sms_failed", provider: result.provider, error: result.error }),
    );
    return fail(502, "We couldn't send the SMS. Please try again.");
  }
  return NextResponse.json({});
}
