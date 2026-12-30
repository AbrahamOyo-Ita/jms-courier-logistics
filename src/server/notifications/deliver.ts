import "server-only";

import * as webpush from "web-push";

import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from "@/lib/auth/schemas";
import { deliveryCodeEmail, trackingEmail } from "@/lib/email/templates";
import { STATUS_META, isShipmentStatus } from "@/lib/tracking/statuses";
import { adminDb } from "@/server/db";
import { emailSite, sendEmail } from "@/server/email/send";
import { sendSms } from "@/server/sms/providers";

type Row = Record<string, unknown>;
type Channel = "push" | "sms" | "email";
/** Backoff doubles from 30 seconds to an hour, so this is roughly two days. */
const MAX_ATTEMPTS = 55;

function prefs(value: unknown): NotificationPrefs {
  const stored = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const result = structuredClone(DEFAULT_NOTIFICATION_PREFS);
  for (const group of Object.keys(result) as (keyof NotificationPrefs)[]) {
    const channels = stored[group];
    if (!channels || typeof channels !== "object") continue;
    for (const channel of Object.keys(result[group]) as (keyof NotificationPrefs[typeof group])[]) {
      if (typeof (channels as Record<string, unknown>)[channel] === "boolean")
        result[group][channel] = (channels as Record<string, boolean>)[channel];
    }
  }
  result.shipment_updates.in_app = true;
  return result;
}

function emailAddress(value: unknown): string | null {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
}
function phone(value: unknown): string | null {
  return typeof value === "string" && /^\+[1-9]\d{7,14}$/.test(value) ? value : null;
}

function configurePush(): boolean {
  const {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
  } = process.env;
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

/** Fan out one immutable event. The outbox retries failed channels without replaying successes. */
export async function notify(eventId: string): Promise<{ complete: boolean; attempts: number }> {
  const db = adminDb();
  const { data: event, error } = await db.from("tracking_events").select("*").eq("id", eventId).single();
  if (error || !event) throw new Error("tracking event unavailable");
  const e = event as Row;
  const { data: shipment } = await db.from("shipments").select("*").eq("id", e.shipment_id).single();
  if (!shipment) throw new Error("shipment unavailable");
  const s = shipment as Row;
  const status = String(e.status);
  if (!isShipmentStatus(status)) throw new Error("unknown tracking status");
  const { data: custom } = await db
    .from("notification_templates")
    .select("title,body")
    .eq("status", status)
    .maybeSingle();
  const title = String(custom?.title ?? STATUS_META[status].label);
  const body = String(custom?.body ?? STATUS_META[status].description);
  const trackingId = String(s.tracking_id);
  const publicUrl = `${emailSite()}/track/${trackingId}`;
  const { data: cities } = await db
    .from("cities")
    .select("id,name")
    .in("id", [s.origin_city_id, s.destination_city_id]);
  const city = (id: unknown) => cities?.find((c) => c.id === id)?.name as string | undefined;
  const [from, to] = [city(s.origin_city_id), city(s.destination_city_id)];
  const email = (guest?: "sender" | "receiver") =>
    trackingEmail({
      status,
      title,
      body,
      trackingId,
      route: from && to ? `${from} → ${to}` : null,
      eta: s.eta ? new Date(String(s.eta)).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Africa/Lagos" }) : null,
      url: publicUrl,
      guest,
    });
  const message = `${title}: ${body} Track ${trackingId}: ${publicUrl}`;
  const userIds = [
    ...new Set([s.sender_user_id, s.receiver_user_id].filter((v): v is string => typeof v === "string")),
  ];
  const { data: delivered } = await db
    .from("notification_deliveries")
    .select("channel,destination")
    .eq("event_id", eventId);
  const sent = new Set((delivered ?? []).map((d) => `${d.channel}:${d.destination}`));
  let failures = 0;
  let attempts = 0;
  const record = async (channel: Channel, destination: string) => {
    const { error: recordError } = await db
      .from("notification_deliveries")
      .upsert({ event_id: eventId, channel, destination });
    if (recordError) throw recordError;
    sent.add(`${channel}:${destination}`);
  };

  for (const userId of userIds) {
    const { data: profile } = await db
      .from("profiles")
      .select("phone,notification_prefs")
      .eq("id", userId)
      .maybeSingle();
    const { data: authUser } = await db.auth.admin.getUserById(userId);
    const { data: roles } = await db.from("user_roles").select("role").eq("user_id", userId);
    const base = roles?.some((r) => r.role === "merchant_owner" || r.role === "merchant_staff") ? "/biz" : "/app";
    const href = `${base}/shipments/${s.id}`;
    const preference = prefs(profile?.notification_prefs);
    const { error: noticeError } = await db
      .from("notifications")
      .upsert(
        { user_id: userId, event_id: eventId, shipment_id: s.id, title, body, href },
        { onConflict: "user_id,event_id", ignoreDuplicates: true },
      );
    if (noticeError) failures++;
    const userPhone = phone(profile?.phone ?? authUser?.user?.phone);
    const userEmail = emailAddress(authUser?.user?.email);
    if (preference.shipment_updates.sms && userPhone && !sent.has(`sms:${userPhone}`)) {
      attempts++;
      if ((await sendSms(userPhone, message)).ok) await record("sms", userPhone);
      else failures++;
    }
    if (preference.shipment_updates.email && userEmail && !sent.has(`email:${userEmail}`)) {
      attempts++;
      if (await sendEmail(userEmail, email(), `track/${eventId}/${userEmail}`)) await record("email", userEmail);
      else failures++;
    }
    if (preference.shipment_updates.push) {
      const { data: devices } = await db
        .from("push_subscriptions")
        .select("id,endpoint,p256dh,auth_key")
        .eq("user_id", userId);
      for (const device of devices ?? []) {
        if (sent.has(`push:${device.endpoint}`)) continue;
        attempts++;
        if (!configurePush()) {
          failures++;
          continue;
        }
        try {
          await webpush.sendNotification(
            { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth_key } },
            JSON.stringify({ title, body, url: href }),
            { TTL: 86400 },
          );
          await record("push", device.endpoint);
        } catch (pushError) {
          const code = (pushError as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) {
            await db.from("push_subscriptions").delete().eq("id", device.id);
          } else failures++;
        }
      }
    }
  }

  // Receivers, and senders who booked at a counter, may have no account. They still receive
  // the public tracking link.
  for (const guest of ["receiver", "sender"] as const) {
    if (s[`${guest}_user_id`]) continue;
    const guestPhone = phone(s[`${guest}_phone`]);
    const guestEmail = emailAddress(s[`${guest}_email`]);
    if (guestPhone && !sent.has(`sms:${guestPhone}`)) {
      attempts++;
      if ((await sendSms(guestPhone, message)).ok) await record("sms", guestPhone);
      else failures++;
    }
    if (guestEmail && !sent.has(`email:${guestEmail}`)) {
      attempts++;
      if (await sendEmail(guestEmail, email(guest), `track/${eventId}/${guestEmail}`)) await record("email", guestEmail);
      else failures++;
    }
  }

  const { data: codeRow } = await db
    .from("delivery_code_outbox")
    .select("code,sent_at")
    .eq("event_id", eventId)
    .maybeSingle();
  if (codeRow && !codeRow.sent_at) {
    let receiverPhone = phone(s.receiver_phone);
    let receiverEmail = emailAddress(s.receiver_email);
    if (typeof s.receiver_user_id === "string") {
      const { data: receiverProfile } = await db
        .from("profiles")
        .select("phone")
        .eq("id", s.receiver_user_id)
        .maybeSingle();
      const { data: receiverAuth } = await db.auth.admin.getUserById(s.receiver_user_id);
      receiverPhone ??= phone(receiverProfile?.phone ?? receiverAuth?.user?.phone);
      receiverEmail ??= emailAddress(receiverAuth?.user?.email);
    }
    const otpText = `JMS delivery code for ${trackingId}: ${codeRow.code}. Give it only to the rider when your parcel arrives.`;
    let sentCode = false;
    if (receiverPhone) sentCode = (await sendSms(receiverPhone, otpText)).ok;
    if (receiverEmail) {
      const codeEmail = deliveryCodeEmail({ trackingId, code: String(codeRow.code), url: publicUrl });
      sentCode = (await sendEmail(receiverEmail, codeEmail, `code/${eventId}/${receiverEmail}`)) || sentCode;
    }
    if (sentCode) await db.from("delivery_code_outbox").delete().eq("event_id", eventId);
    else failures++;
  }
  return { complete: failures === 0, attempts };
}

export async function drainNotificationOutbox(limit = 20): Promise<{ processed: number; pending: number }> {
  const db = adminDb();
  const { data: rows, error } = await db
    .from("notification_outbox")
    .select("id,event_id,attempts")
    .is("completed_at", null)
    .lte("next_attempt_at", new Date().toISOString())
    .order("created_at")
    .limit(limit);
  if (error) throw error;
  let pending = 0;
  for (const row of rows ?? []) {
    try {
      const result = await notify(row.event_id);
      if (result.complete)
        await db
          .from("notification_outbox")
          .update({ completed_at: new Date().toISOString(), last_error: null })
          .eq("id", row.id);
      else throw new Error("channel unavailable");
    } catch (err) {
      pending++;
      const attempts = row.attempts + 1;
      // After about two days a tracking update is old news. Without a limit, one address
      // that always fails would be retried for ever and slow everyone else's messages.
      const giveUp = attempts >= MAX_ATTEMPTS;
      if (giveUp)
        console.error(JSON.stringify({ level: "error", msg: "notification_given_up", event: row.event_id, attempts }));
      await db
        .from("notification_outbox")
        .update({
          attempts,
          completed_at: giveUp ? new Date().toISOString() : null,
          next_attempt_at: new Date(Date.now() + Math.min(3600, 2 ** attempts * 15) * 1000).toISOString(),
          last_error: (err as Error).message.slice(0, 200),
        })
        .eq("id", row.id);
    }
  }
  return { processed: rows?.length ?? 0, pending };
}

/** Deliver queued job offers to subscribed rider and partner devices. */
export async function drainJobOfferOutbox(limit = 20): Promise<{ processed: number; pending: number }> {
  const db = adminDb();
  const { data: rows, error } = await db.from("job_push_outbox")
    .select("job_id,user_id,attempts").is("completed_at",null)
    .lte("next_attempt_at",new Date().toISOString()).limit(limit);
  if (error) throw error;
  let pending = 0;
  for (const row of rows ?? []) {
    try {
      const { data: job } = await db.from("delivery_jobs").select("id,status,shipment_id,rider_id")
        .eq("id",row.job_id).single();
      if (!job || job.status !== "assigned") {
        await db.from("job_push_outbox").update({completed_at:new Date().toISOString()})
          .eq("job_id",row.job_id).eq("user_id",row.user_id);
        continue;
      }
      const { data: shipment } = await db.from("shipments").select("tracking_id")
        .eq("id",job.shipment_id).single();
      const { data: devices } = await db.from("push_subscriptions")
        .select("id,endpoint,p256dh,auth_key").eq("user_id",row.user_id);
      if ((devices??[]).length && !configurePush()) throw new Error("Push provider unavailable");
      let failed = false;
      for (const device of devices ?? []) {
        const { data: sent } = await db.from("job_push_deliveries").select("job_id")
          .eq("job_id",row.job_id).eq("endpoint",device.endpoint).maybeSingle();
        if (sent) continue;
        try {
          await webpush.sendNotification(
            {endpoint:device.endpoint,keys:{p256dh:device.p256dh,auth:device.auth_key}},
            JSON.stringify({title:"New JMS job offer",body:`Review ${shipment?.tracking_id??"your new job"} before it expires.`,
              url:job.rider_id?"/rider":"/partner"}),{TTL:3600});
          await db.from("job_push_deliveries").upsert({job_id:row.job_id,endpoint:device.endpoint});
        } catch (pushError) {
          const code=(pushError as {statusCode?:number}).statusCode;
          if(code===404||code===410)await db.from("push_subscriptions").delete().eq("id",device.id);
          else failed=true;
        }
      }
      if(failed)throw new Error("Push delivery failed");
      await db.from("job_push_outbox").update({completed_at:new Date().toISOString()})
        .eq("job_id",row.job_id).eq("user_id",row.user_id);
    } catch {
      pending++;
      const attempts=row.attempts+1;
      await db.from("job_push_outbox").update({attempts,
        next_attempt_at:new Date(Date.now()+Math.min(3600,2**attempts*15)*1000).toISOString()})
        .eq("job_id",row.job_id).eq("user_id",row.user_id);
    }
  }
  return {processed:rows?.length??0,pending};
}
