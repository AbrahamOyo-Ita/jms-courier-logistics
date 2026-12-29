import "server-only";

/**
 * SMS providers (A4): Termii primary for Nigeria, Twilio fallback. Each provider is
 * used only when its credentials are set. Message bodies never go to the logs.
 */

export type SmsResult = { ok: true; provider: string; id?: string } | { ok: false; provider: string; error: string };
export interface SmsProvider {
  name: string;
  configured(): boolean;
  send(toE164: string, body: string): Promise<SmsResult>;
}

const TIMEOUT_MS = 8000;

export const termii: SmsProvider = {
  name: "termii",
  configured: () => Boolean(process.env.TERMII_API_KEY && process.env.TERMII_SENDER_ID),
  async send(to, body) {
    const base = process.env.TERMII_BASE_URL || "https://api.ng.termii.com";
    try {
      const res = await fetch(`${base}/api/sms/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TERMII_API_KEY,
          to: to.replace(/^\+/, ""),
          from: process.env.TERMII_SENDER_ID,
          sms: body,
          type: "plain",
          // The DND route reaches numbers on Nigeria's do-not-disturb list (needed for OTPs).
          channel: "dnd",
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const json = (await res.json().catch(() => ({}))) as { message_id?: string; message?: string };
      return res.ok && json.message_id
        ? { ok: true, provider: "termii", id: json.message_id }
        : { ok: false, provider: "termii", error: `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, provider: "termii", error: (err as Error).name };
    }
  },
};

export const twilio: SmsProvider = {
  name: "twilio",
  configured: () =>
    Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER),
  async send(to, body) {
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM_NUMBER!, Body: body }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const json = (await res.json().catch(() => ({}))) as { sid?: string };
      return res.ok && json.sid
        ? { ok: true, provider: "twilio", id: json.sid }
        : { ok: false, provider: "twilio", error: `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, provider: "twilio", error: (err as Error).name };
    }
  },
};

/** Nigerian numbers go to Termii first; others to Twilio first. */
export function providerOrder(toE164: string, providers: SmsProvider[] = [termii, twilio]): SmsProvider[] {
  const [t, w] = [providers.find((p) => p.name === "termii"), providers.find((p) => p.name === "twilio")];
  const order = toE164.startsWith("+234") ? [t, w] : [w, t];
  return order.filter((p): p is SmsProvider => Boolean(p?.configured()));
}

export async function sendSms(toE164: string, body: string, providers?: SmsProvider[]): Promise<SmsResult> {
  const order = providerOrder(toE164, providers);
  if (order.length === 0) return { ok: false, provider: "none", error: "no SMS provider configured" };
  let last: SmsResult = { ok: false, provider: "none", error: "not attempted" };
  for (const p of order) {
    last = await p.send(toE164, body);
    if (last.ok) return last;
    console.warn(
      JSON.stringify({
        level: "warn",
        msg: "sms_provider_failed",
        provider: p.name,
        error: last.ok ? null : last.error,
      }),
    );
  }
  return last;
}

export function otpMessage(code: string): string {
  return `Your JMS code is ${code}. It expires in 10 minutes. Never share it with anyone, not even JMS staff.`;
}
