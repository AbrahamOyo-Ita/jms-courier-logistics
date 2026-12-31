import "server-only";

import { brand } from "@/lib/config/brand";
import { renderEmail } from "@/lib/email/layout";
import type { EmailMessage } from "@/lib/email/templates";
import { getContact } from "@/server/content/settings";

/** The only place JMS calls Resend. Every email goes out as branded HTML plus plain text. */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Absolute site address without a trailing slash, for links and the logo in emails. */
export const emailSite = () => (process.env.NEXT_PUBLIC_SITE_URL || brand.website).replace(/\/+$/, "");

/**
 * Sends one email; false when it was not accepted. Pass `key` for anything a queue may
 * retry: Resend then drops the duplicate if the first attempt went through but its answer
 * was lost.
 */
export async function sendEmail(to: string, message: EmailMessage, key?: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const contact = await getContact();
    const { html, text } = renderEmail(message, emailSite(), contact);
    const headers: Record<string, string> = {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    };
    if (key) headers["Idempotency-Key"] = key.slice(0, 256);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        // A line break in a name or ticket title must not reach a header.
        subject: message.subject.replace(/\s+/g, " ").trim().slice(0, 200),
        html,
        text,
        reply_to: contact.email,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    // 409: this key was already accepted (or is being sent by a parallel run).
    if (response.ok || (key && response.status === 409)) return true;
    console.error(JSON.stringify({ level: "error", msg: "email_rejected", status: response.status }));
    return false;
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "email_failed", error: (err as Error).name }));
    return false;
  }
}
