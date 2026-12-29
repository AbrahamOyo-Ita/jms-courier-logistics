"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { WEBHOOK_EVENTS } from "@/lib/developers/openapi";
import { webhookUrlProblem } from "@/lib/developers/webhook-url";
import { generateApiKey, generateWebhookSecret } from "@/server/api/keys";
import { drainWebhookDeliveries } from "@/server/api/webhooks";
import { adminDb } from "@/server/db";
import { requireMerchant } from "@/server/merchant/context";

/** Developers page (/biz/developers): needs the manage_api permission. */
type Result = { ok: true; message: string; secret?: string } | { ok: false; message: string };
const PATH = "/biz/developers";

export async function createApiKey(input: unknown): Promise<Result> {
  const parsed = z.object({ name: z.string().trim().min(1).max(80), mode: z.enum(["test", "live"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Name the key and choose test or live." };
  const access = await requireMerchant("manage_api", { approved: parsed.data.mode === "live" });
  if (!access.ok)
    return parsed.data.mode === "live" && access.message.includes("approval")
      ? { ok: false, message: "Live keys are available once JMS approves your business. Use a test key meanwhile." }
      : access;
  const db = adminDb();
  const { count } = await db
    .from("api_keys")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", access.ctx.org.id)
    .is("revoked_at", null);
  if ((count ?? 0) >= 10) return { ok: false, message: "Revoke an unused key first (10 active keys at most)." };
  const { key, hash, prefix } = generateApiKey(parsed.data.mode);
  const { error } = await db.from("api_keys").insert({
    organization_id: access.ctx.org.id,
    name: parsed.data.name,
    mode: parsed.data.mode,
    prefix,
    key_hash: hash,
    created_by: access.ctx.userId,
  });
  if (error) return { ok: false, message: "Could not create the key." };
  revalidatePath(PATH);
  return { ok: true, message: "Copy this key now. It will not be shown again.", secret: key };
}

export async function revokeApiKey(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Key not found." };
  const access = await requireMerchant("manage_api", { approved: false });
  if (!access.ok) return access;
  const { data } = await adminDb()
    .from("api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", access.ctx.org.id)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (!data) return { ok: false, message: "Key not found or already revoked." };
  revalidatePath(PATH);
  return { ok: true, message: "Key revoked. Requests with it now fail with 401." };
}

const events = z.array(z.enum(WEBHOOK_EVENTS.map((e) => e.type) as [string, ...string[]])).min(1);

export async function createEndpoint(input: unknown): Promise<Result> {
  const parsed = z.object({ url: z.string().trim().max(500), events, mode: z.enum(["test", "live"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a URL and choose at least one event." };
  const problem = webhookUrlProblem(parsed.data.url);
  if (problem) return { ok: false, message: problem };
  const access = await requireMerchant("manage_api", { approved: false });
  if (!access.ok) return access;
  const { count } = await adminDb()
    .from("webhook_endpoints")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", access.ctx.org.id)
    .is("deleted_at", null);
  if ((count ?? 0) >= 20) return { ok: false, message: "Up to 20 endpoints per business. Delete one you no longer use." };
  const secret = generateWebhookSecret();
  const { error } = await adminDb()
    .from("webhook_endpoints")
    .insert({
      organization_id: access.ctx.org.id,
      url: parsed.data.url,
      events: [...new Set(parsed.data.events)],
      mode: parsed.data.mode,
      secret,
      created_by: access.ctx.userId,
    });
  if (error) return { ok: false, message: "Could not save the endpoint." };
  revalidatePath(PATH);
  return { ok: true, message: "Copy the signing secret now. It will not be shown again.", secret };
}

async function ownEndpoint(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const access = await requireMerchant("manage_api", { approved: false });
  if (!access.ok) return null;
  const { data } = await adminDb()
    .from("webhook_endpoints")
    .select("id,is_active")
    .eq("id", id)
    .eq("organization_id", access.ctx.org.id)
    .is("deleted_at", null)
    .maybeSingle();
  return data ? { ...data, orgId: access.ctx.org.id } : null;
}

export async function rotateEndpointSecret(id: string): Promise<Result> {
  const e = await ownEndpoint(id);
  if (!e) return { ok: false, message: "Endpoint not found." };
  const secret = generateWebhookSecret();
  await adminDb().from("webhook_endpoints").update({ secret }).eq("id", e.id);
  return { ok: true, message: "New secret. Update your server now; the old one stopped working.", secret };
}

export async function setEndpointActive(id: string, active: boolean): Promise<Result> {
  const e = await ownEndpoint(id);
  if (!e) return { ok: false, message: "Endpoint not found." };
  await adminDb().from("webhook_endpoints").update({ is_active: active }).eq("id", e.id);
  revalidatePath(PATH);
  return { ok: true, message: active ? "Endpoint enabled." : "Endpoint paused." };
}

export async function deleteEndpoint(id: string): Promise<Result> {
  const e = await ownEndpoint(id);
  if (!e) return { ok: false, message: "Endpoint not found." };
  await adminDb()
    .from("webhook_endpoints")
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq("id", e.id);
  revalidatePath(PATH);
  return { ok: true, message: "Endpoint deleted." };
}

/** Puts a failed or pending delivery back at the front of the queue and sends it now. */
export async function retryDelivery(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Delivery not found." };
  const access = await requireMerchant("manage_api", { approved: false });
  if (!access.ok) return access;
  const { data } = await adminDb()
    .from("webhook_deliveries")
    .update({ status: "pending", next_attempt_at: new Date().toISOString(), attempts: 0 })
    .eq("id", id)
    .eq("organization_id", access.ctx.org.id)
    .neq("status", "succeeded")
    .select("id")
    .maybeSingle();
  if (!data) return { ok: false, message: "Only pending or failed deliveries can be retried." };
  await drainWebhookDeliveries(20).catch(() => null);
  revalidatePath(PATH);
  return { ok: true, message: "Retry sent. Refresh the event log for the result." };
}

/** A signed sample event, so the merchant can test signature checks end to end. */
export async function sendTestEvent(id: string): Promise<Result> {
  const e = await ownEndpoint(id);
  if (!e) return { ok: false, message: "Endpoint not found." };
  const { error } = await adminDb()
    .from("webhook_deliveries")
    .insert({
      endpoint_id: e.id,
      organization_id: e.orgId,
      event_id: `whevt_test_${crypto.randomUUID().replace(/-/g, "")}`,
      event_type: "shipment.status_updated",
      mode: "test",
      payload: {
        trackingId: "JMS-NG-NG-900000",
        reference: "TEST-EVENT",
        event: { id: "evt_test", status: "in_transit", city: "Lagos", countryCode: "NG", occurredAt: new Date().toISOString() },
      },
    });
  if (error) return { ok: false, message: "Could not queue the test event." };
  await drainWebhookDeliveries(20).catch(() => null);
  revalidatePath(PATH);
  return { ok: true, message: "Test event sent. See the event log for your endpoint's answer." };
}
