"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BUY_SHIP_STATUS_META, type BuyShipStatus } from "@/lib/buyship/schema";
import { formatMoney, type Currency } from "@/lib/pricing/engine";
import type { Role } from "@/lib/auth/roles";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { noticeUser } from "@/server/notifications/notice";
import { recordAudit } from "@/server/security/audit";

/** Staff side of Buy & Ship and the compliance settings. Every change is audited. */
const OPS: Role[] = ["super_admin", "country_admin", "operations_manager"];
const SETTINGS: Role[] = ["super_admin", "finance_officer"];
type Result = { ok: true; message: string } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });

async function scopedRequest(id: string) {
  const scope = await getAdminScope();
  if (!scope.available) return null;
  let q = adminDb().from("buy_ship_requests").select("*").eq("id", id);
  if (scope.originCities) q = q.in("destination_city_id", scope.originCities);
  const { data } = await q.maybeSingle();
  return data as Record<string, unknown> | null;
}

async function tell(request: Record<string, unknown>, status: BuyShipStatus, extra?: string) {
  await noticeUser({
    userId: String(request.user_id),
    sourceKey: `buyship:${request.id}:${status}:${Date.now()}`,
    title: `${request.reference}: ${BUY_SHIP_STATUS_META[status].label}`,
    body: extra ?? BUY_SHIP_STATUS_META[status].customer,
    href: `/app/buy-and-ship/${request.id}`,
  });
}

export async function quoteBuyShip(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.uuid(),
      itemCostMinor: z.number().int().positive().max(100_000_000_000),
      shippingMinor: z.number().int().min(0).max(100_000_000_000),
      dutiesMinor: z.number().int().min(0).max(100_000_000_000),
      validDays: z.number().int().min(1).max(14),
      note: z.string().trim().max(2000).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Check the quote amounts.");
  const access = await requireStaffActor(OPS);
  if (!access.ok) return fail("You cannot quote Buy & Ship requests.");
  const before = await scopedRequest(parsed.data.id);
  if (!before) return fail("Request is outside your scope.");
  const expires = new Date(Date.now() + parsed.data.validDays * 86_400_000).toISOString();
  const { data: total, error } = await adminDb().rpc("quote_buy_ship_request", {
    p_id: before.id,
    p_item_cost_minor: parsed.data.itemCostMinor,
    p_shipping_minor: parsed.data.shippingMinor,
    p_duties_minor: parsed.data.dutiesMinor,
    p_expires_at: expires,
    p_note: parsed.data.note ?? "",
    p_actor: access.actor.id,
  });
  if (error) return fail(error.message.includes("not confirmed") || error.message.includes("started paying") ? error.message : "Could not save the quote.");
  const after = await scopedRequest(parsed.data.id);
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "buy_ship_quoted", entityType: "buy_ship_request", entityId: String(before.id), before, after });
  await tell(after ?? before, "quoted");
  revalidatePath(`/admin/buy-and-ship/${before.id}`);
  return { ok: true, message: `Quote sent. Total ${formatMoney(Number(total), (after ?? before).currency as Currency)}.` };
}

export async function advanceBuyShip(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(["purchased", "received_at_hub", "shipped", "delivered"]),
      note: z.string().trim().max(2000).optional(),
      storeOrderRef: z.string().trim().max(200).optional(),
      inboundTracking: z.string().trim().max(120).optional(),
      trackingId: z.string().trim().regex(/^JMS-[A-Z]{2}-[A-Z]{2}-\d{6}$/).optional().or(z.literal("")),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Check the details for this step.");
  const access = await requireStaffActor(OPS);
  if (!access.ok) return fail("You cannot update Buy & Ship requests.");
  const before = await scopedRequest(parsed.data.id);
  if (!before) return fail("Request is outside your scope.");
  const db = adminDb();
  let shipmentId: string | null = null;
  if (parsed.data.trackingId) {
    const { data: s } = await db.from("shipments").select("id").eq("tracking_id", parsed.data.trackingId).maybeSingle();
    if (!s) return fail("No shipment has that tracking ID.");
    shipmentId = s.id;
  }
  if (parsed.data.status === "shipped" && !shipmentId && !before.shipment_id)
    return fail("Link the JMS shipment (tracking ID) that carries these items.");
  const { error } = await db.rpc("advance_buy_ship_request", {
    p_id: before.id,
    p_status: parsed.data.status,
    p_note: parsed.data.note ?? "",
    p_actor: access.actor.id,
    p_store_order_ref: parsed.data.storeOrderRef ?? null,
    p_inbound_tracking: parsed.data.inboundTracking ?? null,
    p_shipment_id: shipmentId,
  });
  if (error) return fail(error.message.startsWith("Next step") || error.message.startsWith("Enter") ? error.message : "Could not update the request.");
  const after = await scopedRequest(parsed.data.id);
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: `buy_ship_${parsed.data.status}`, entityType: "buy_ship_request", entityId: String(before.id), before, after });
  await tell(after ?? before, parsed.data.status);
  revalidatePath(`/admin/buy-and-ship/${before.id}`);
  return { ok: true, message: `Marked ${BUY_SHIP_STATUS_META[parsed.data.status].label.toLowerCase()}.` };
}

export async function cancelBuyShipByStaff(input: unknown): Promise<Result> {
  const parsed = z.object({ id: z.uuid(), reason: z.string().trim().min(3).max(1000) }).safeParse(input);
  if (!parsed.success) return fail("Give the customer a reason.");
  const access = await requireStaffActor(OPS);
  if (!access.ok) return fail("You cannot cancel Buy & Ship requests.");
  const before = await scopedRequest(parsed.data.id);
  if (!before) return fail("Request is outside your scope.");
  const { data, error } = await adminDb().rpc("cancel_buy_ship_request", { p_id: before.id, p_reason: parsed.data.reason, p_actor: access.actor.id });
  if (error) return fail("Could not cancel the request.");
  if (data === "not_cancellable") return fail("Items are already bought. Handle this as a return or claim instead.");
  if (data === "already_cancelled") return fail("Already cancelled.");
  const after = await scopedRequest(parsed.data.id);
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "buy_ship_cancelled", entityType: "buy_ship_request", entityId: String(before.id), before, after });
  await tell(after ?? before, "cancelled", data === "refunded_to_wallet"
    ? `Cancelled: ${parsed.data.reason}. The full amount is back in your JMS wallet.`
    : `Cancelled: ${parsed.data.reason}.`);
  revalidatePath(`/admin/buy-and-ship/${before.id}`);
  return { ok: true, message: data === "refunded_to_wallet" ? "Cancelled and refunded to the customer's wallet." : "Cancelled." };
}

export async function updateBuyShipFeeRule(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      currency: z.enum(["NGN", "GHS"]),
      percentBps: z.number().int().min(0).max(10000),
      minFeeMinor: z.number().int().min(0).max(100_000_000_00),
      flatFeeMinor: z.number().int().min(0).max(100_000_000_00),
      confirmed: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Check the fee values.");
  const access = await requireStaffActor(SETTINGS);
  if (!access.ok) return fail("Only a super admin or finance officer can change fees.");
  const db = adminDb();
  const { data: before } = await db.from("buy_ship_fee_rules").select("*").eq("currency", parsed.data.currency).single();
  const after = {
    percent_bps: parsed.data.percentBps,
    min_fee_minor: parsed.data.minFeeMinor,
    flat_fee_minor: parsed.data.flatFeeMinor,
    is_placeholder: !parsed.data.confirmed,
    updated_by: access.actor.id,
  };
  const { error } = await db.from("buy_ship_fee_rules").update(after).eq("currency", parsed.data.currency);
  if (error) return fail("Could not save the fee rule.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "buy_ship_fee_updated", entityType: "buy_ship_fee_rule", entityId: parsed.data.currency, before, after });
  revalidatePath("/admin/settings/compliance");
  return { ok: true, message: parsed.data.confirmed ? "Fee rule saved and confirmed. Staff can now send quotes." : "Saved as a placeholder. Quotes stay blocked." };
}

export async function updateKycThreshold(input: unknown): Promise<Result> {
  const parsed = z
    .object({ currency: z.enum(["NGN", "GHS"]), thresholdMinor: z.number().int().min(0).max(100_000_000_000), confirmed: z.boolean() })
    .safeParse(input);
  if (!parsed.success) return fail("Check the threshold.");
  const access = await requireStaffActor(["super_admin"]);
  if (!access.ok) return fail("Only a super admin can change compliance thresholds.");
  const db = adminDb();
  const { data: before } = await db.from("compliance_settings").select("*").eq("currency", parsed.data.currency).single();
  const after = { kyc_threshold_minor: parsed.data.thresholdMinor, is_placeholder: !parsed.data.confirmed, updated_by: access.actor.id };
  const { error } = await db.from("compliance_settings").update(after).eq("currency", parsed.data.currency);
  if (error) return fail("Could not save the threshold.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "kyc_threshold_updated", entityType: "compliance_setting", entityId: parsed.data.currency, before, after });
  revalidatePath("/admin/settings/compliance");
  return { ok: true, message: "Threshold saved." };
}
