import "server-only";

import { createHmac } from "node:crypto";
import { STATUS_META, type ShipmentStatus } from "@/lib/tracking/statuses";
import { BlockedAddressError, pinnedPost } from "@/server/api/pinned-post";
import { adminDb } from "@/server/db";

/**
 * Webhook delivery (Phase 7). Each delivery is signed with the endpoint's secret:
 *   X-JMS-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<body>")>
 * Receivers should reject timestamps older than five minutes. Failed deliveries retry
 * with backoff; after the last attempt they are marked failed and can be retried by hand.
 */
const BACKOFF_MINUTES = [1, 5, 30, 120, 360, 720, 1440];
export const MAX_ATTEMPTS = BACKOFF_MINUTES.length + 1;

export function signWebhook(secret: string, timestamp: number, body: string): string {
  const v1 = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

type Delivery = {
  id: string;
  endpoint_id: string;
  event_id: string;
  event_type: string;
  mode: "test" | "live";
  payload: { trackingId: string; reference: string | null; event: Record<string, unknown> };
  attempts: number;
  created_at: string;
};

/** The documented WebhookEvent body, with the status label and description added. */
export function webhookBody(d: Pick<Delivery, "event_id" | "event_type" | "mode" | "payload" | "created_at">) {
  const status = String(d.payload.event.status ?? "") as ShipmentStatus;
  const meta = STATUS_META[status];
  const event = Object.fromEntries(
    Object.entries({ ...d.payload.event, label: meta?.label, description: meta?.description }).filter(
      ([, v]) => v !== null && v !== undefined,
    ),
  );
  return {
    id: d.event_id,
    type: d.event_type,
    createdAt: new Date(d.created_at).toISOString(),
    mode: d.mode,
    data: { trackingId: d.payload.trackingId, reference: d.payload.reference ?? null, event },
  };
}

async function deliver(d: Delivery, endpoint: { url: string; secret: string; is_active: boolean; deleted_at: string | null }) {
  const db = adminDb();
  const attempts = d.attempts + 1;
  let status: number | null = null;
  let error: string | null = null;
  if (!endpoint.is_active || endpoint.deleted_at) error = "Endpoint is disabled.";
  else {
    const body = JSON.stringify(webhookBody(d));
    const t = Math.floor(Date.now() / 1000);
    try {
      status = await pinnedPost(
        endpoint.url,
        {
          "Content-Type": "application/json",
          "User-Agent": "JMS-Webhooks/1.0",
          "X-JMS-Event": d.event_type,
          "X-JMS-Delivery": d.id,
          "X-JMS-Signature": signWebhook(endpoint.secret, t, body),
        },
        body,
      );
      if (status < 200 || status >= 300) error = `Endpoint answered ${status}.`;
    } catch (e) {
      if (e instanceof BlockedAddressError) error = "URL does not resolve to a public address.";
      else error = (e as Error).name === "TimeoutError" ? "No answer within 10 seconds." : "Connection failed.";
    }
  }
  const now = new Date();
  if (!error) {
    await db
      .from("webhook_deliveries")
      .update({ status: "succeeded", attempts, last_status: status, last_error: null, last_attempt_at: now.toISOString(), delivered_at: now.toISOString() })
      .eq("id", d.id);
    return true;
  }
  const done = attempts >= MAX_ATTEMPTS;
  await db
    .from("webhook_deliveries")
    .update({
      status: done ? "failed" : "pending",
      attempts,
      last_status: status,
      last_error: error.slice(0, 500),
      last_attempt_at: now.toISOString(),
      next_attempt_at: new Date(now.getTime() + (BACKOFF_MINUTES[attempts - 1] ?? 1440) * 60_000).toISOString(),
    })
    .eq("id", d.id);
  return false;
}

/** Sends due deliveries. Called by the cron route and after sandbox events. */
export async function drainWebhookDeliveries(limit = 50) {
  const db = adminDb();
  const { data: due, error } = await db
    .from("webhook_deliveries")
    .select("id,endpoint_id,event_id,event_type,mode,payload,attempts,created_at")
    .eq("status", "pending")
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at")
    .limit(limit);
  if (error) throw new Error("Webhook queue unavailable.");
  if (!due?.length) return { sent: 0, failed: 0 };
  const { data: endpoints } = await db
    .from("webhook_endpoints")
    .select("id,url,secret,is_active,deleted_at")
    .in("id", [...new Set(due.map((d) => d.endpoint_id))]);
  const byId = new Map((endpoints ?? []).map((e) => [e.id as string, e]));
  let sent = 0;
  let failed = 0;
  // Ten at a time, so one slow receiver cannot hold up everyone else's events.
  const queue = (due as Delivery[]).filter((d) => byId.has(d.endpoint_id));
  for (let i = 0; i < queue.length; i += 10) {
    const results = await Promise.all(queue.slice(i, i + 10).map((d) => deliver(d, byId.get(d.endpoint_id)!)));
    sent += results.filter(Boolean).length;
    failed += results.filter((ok) => !ok).length;
  }
  return { sent, failed };
}

/** Sandbox events (test keys) go to the business's test endpoints only. */
export async function enqueueSandboxEvent(
  orgId: string,
  type: string,
  data: { trackingId: string; reference: string | null; status: string; city?: string | null; reason?: string | null },
) {
  const db = adminDb();
  const { data: endpoints } = await db
    .from("webhook_endpoints")
    .select("id,events")
    .eq("organization_id", orgId)
    .eq("mode", "test")
    .eq("is_active", true)
    .is("deleted_at", null);
  const targets = (endpoints ?? []).filter((e) => (e.events as string[]).includes(type));
  if (!targets.length) return;
  const eventId = `whevt_${crypto.randomUUID().replace(/-/g, "")}`;
  await db.from("webhook_deliveries").insert(
    targets.map((e) => ({
      endpoint_id: e.id,
      organization_id: orgId,
      event_id: eventId,
      event_type: type,
      mode: "test",
      payload: {
        trackingId: data.trackingId,
        reference: data.reference,
        event: {
          id: `evt_${crypto.randomUUID().replace(/-/g, "")}`,
          status: data.status,
          city: data.city ?? null,
          reason: data.reason ?? null,
          occurredAt: new Date().toISOString(),
        },
      },
    })),
  );
}
