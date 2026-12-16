import "server-only";

import * as webpush from "web-push";

import { DEFAULT_NOTIFICATION_PREFS } from "@/lib/auth/schemas";
import { adminDb } from "@/server/db";
import { sendSms } from "@/server/sms/providers";
import { sendWhatsApp, whatsappConfigured } from "./whatsapp";

/**
 * Transport notification fan-out (A5 rule 5, Phase 12). Postgres writes one
 * transport_notices row per passenger and milestone inside the same transaction as the
 * event, so nothing is missed; this drain delivers in-app, push, SMS, email and WhatsApp
 * according to the user's "Trips" preferences, and retries failed channels without
 * repeating the ones that worked. Urgent notices (cancellations) always go by SMS.
 */
type Notice = {
  id: string;
  user_id: string;
  source_key: string;
  title: string;
  body: string;
  href: string;
  urgent: boolean;
  sent_channels: string[];
  attempts: number;
};

const MAX_ATTEMPTS = 6;
const SITE = () => process.env.NEXT_PUBLIC_SITE_URL || "https://www.jmslogistics.com";

function tripPrefs(value: unknown) {
  const base = { ...DEFAULT_NOTIFICATION_PREFS.trip_updates };
  const stored = value && typeof value === "object" ? (value as Record<string, unknown>).trip_updates : null;
  if (stored && typeof stored === "object")
    for (const k of Object.keys(base) as (keyof typeof base)[]) {
      const v = (stored as Record<string, unknown>)[k];
      if (typeof v === "boolean") base[k] = v;
    }
  return base;
}

async function email(to: string, subject: string, text: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

function pushReady(): boolean {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv || !subject) return false;
  webpush.setVapidDetails(subject, pub, priv);
  return true;
}

export async function deliverTransportNotice(n: Notice): Promise<boolean> {
  const db = adminDb();
  const sent = new Set(n.sent_channels);
  let failed = false;
  const mark = (channel: string) => sent.add(channel);

  if (!sent.has("in_app")) {
    const { error } = await db
      .from("notifications")
      .upsert(
        { user_id: n.user_id, source_key: `transport:${n.source_key}`, title: n.title, body: n.body, href: n.href },
        { onConflict: "user_id,source_key", ignoreDuplicates: true },
      );
    if (error) failed = true;
    else mark("in_app");
  }

  const [{ data: profile }, { data: auth }] = await Promise.all([
    db.from("profiles").select("phone,notification_prefs,whatsapp_opt_in_at").eq("id", n.user_id).maybeSingle(),
    db.auth.admin.getUserById(n.user_id),
  ]);
  const prefs = tripPrefs(profile?.notification_prefs);
  const phone =
    (profile?.phone as string | null) ?? (auth?.user?.phone ? `+${auth.user.phone.replace(/^\+/, "")}` : null);
  const mail = auth?.user?.email ?? null;
  const link = new URL(n.href, SITE()).toString();
  const text = `${n.title}: ${n.body} ${link}`;

  if (prefs.push && !sent.has("push")) {
    const { data: devices } = await db
      .from("push_subscriptions")
      .select("id,endpoint,p256dh,auth_key")
      .eq("user_id", n.user_id);
    if (devices?.length && pushReady()) {
      let any = false;
      for (const d of devices) {
        try {
          await webpush.sendNotification(
            { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth_key } },
            JSON.stringify({ title: n.title, body: n.body, url: n.href }),
            { TTL: 6 * 3600, urgency: n.urgent ? "high" : "normal" },
          );
          any = true;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", d.id);
        }
      }
      if (any) mark("push");
    } else mark("push"); // No device or no keys: nothing to retry.
  }

  const wantsText = prefs.sms || n.urgent;
  if (wantsText && phone && !sent.has("sms") && !sent.has("whatsapp")) {
    if (
      whatsappConfigured() &&
      profile?.whatsapp_opt_in_at &&
      (await sendWhatsApp(phone, n.title, `${n.body} ${link}`))
    )
      mark("whatsapp");
    else if ((await sendSms(phone, text)).ok) mark("sms");
    else failed = true;
  }

  if (prefs.email && mail && !sent.has("email")) {
    if (await email(mail, `JMS: ${n.title}`, `${n.body}\n\n${link}`)) mark("email");
    else if (process.env.RESEND_API_KEY) failed = true;
  }

  const attempts = n.attempts + 1;
  const done = !failed || attempts >= MAX_ATTEMPTS;
  await db
    .from("transport_notices")
    .update({ sent_channels: [...sent], attempts, done_at: done ? new Date().toISOString() : null })
    .eq("id", n.id);
  return !failed;
}

export async function drainTransportNotices(limit = 25): Promise<{ processed: number; pending: number }> {
  const db = adminDb();
  const { data } = await db
    .from("transport_notices")
    .select("id,user_id,source_key,title,body,href,urgent,sent_channels,attempts")
    .is("done_at", null)
    .order("urgent", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  let processed = 0;
  for (const n of (data ?? []) as Notice[]) {
    try {
      await deliverTransportNotice(n);
    } catch (e) {
      console.error(
        JSON.stringify({ level: "error", msg: "transport_notice_failed", id: n.id, error: (e as Error).message }),
      );
    }
    processed++;
  }
  const { count } = await db.from("transport_notices").select("id", { count: "exact", head: true }).is("done_at", null);
  return { processed, pending: count ?? 0 };
}

/** Queue a notice from server code (document expiry, case replies). Idempotent on key. */
export async function queueTransportNotice(n: {
  userId: string;
  key: string;
  kind: string;
  title: string;
  body: string;
  href: string;
  urgent?: boolean;
}) {
  await adminDb()
    .from("transport_notices")
    .upsert(
      {
        user_id: n.userId,
        source_key: n.key,
        kind: n.kind,
        title: n.title.slice(0, 120),
        body: n.body.slice(0, 600),
        href: n.href,
        urgent: n.urgent ?? false,
      },
      { onConflict: "user_id,source_key", ignoreDuplicates: true },
    );
}
