"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getPortalSession } from "@/server/auth/session";
import { adminDb, userDb } from "@/server/db";
import { notify } from "@/server/notifications/deliver";
import { isShipmentStatus } from "@/lib/tracking/statuses";
import { isStaffRole } from "@/lib/auth/roles";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";

const inputSchema = z.object({
  shipmentId: z.string().uuid(),
  status: z.string().refine(isShipmentStatus),
  city: z.string().trim().max(120).optional(),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  note: z.string().trim().max(1000).optional(),
  correctionOf: z.string().uuid().optional(),
  deliveryCode: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  photoPath: z.string().max(300).optional(),
  signaturePath: z.string().max(300).optional(),
  clientActionId: z.string().uuid().optional(),
});

export async function appendTrackingEvent(input: z.input<typeof inputSchema>) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Check the scan details." };
  const session = await getPortalSession();
  if (session.kind !== "user") return { ok: false as const, message: "Sign in to record a scan." };
  const p = parsed.data;
  if (session.ctx.roles.some(isStaffRole)) {
    const access = await requireStaffActor(["super_admin", "country_admin", "office_manager", "operations_manager"]);
    if (!access.ok) return { ok: false as const, message: "You cannot record this scan." };
    const scope = await getAdminScope();
    if (!scope.available || scope.originCities?.length === 0)
      return { ok: false as const, message: "This shipment is outside your assigned scope." };
    let check = adminDb().from("shipments").select("id").eq("id", p.shipmentId);
    if (scope.originCities) check = check.in("origin_city_id", scope.originCities);
    const { data: permitted, error: scopeError } = await check.maybeSingle();
    if (scopeError || !permitted) return { ok: false as const, message: "This shipment is outside your assigned scope." };
    if (!p.note?.trim()) return { ok: false as const, message: "Add a reason or handover note." };
  }
  const db = await userDb();
  const args = {
    p_shipment_id: p.shipmentId,
    p_status: p.status,
    p_city: p.city ?? null,
    p_country_code: p.countryCode ?? null,
    p_note: p.note ?? null,
    p_correction_of: p.correctionOf ?? null,
    p_delivery_code: p.deliveryCode ?? null,
    p_photo_path: p.photoPath ?? null,
    p_signature_path: p.signaturePath ?? null,
  };
  const { data: eventId, error } = p.clientActionId
    ? await db.rpc("append_tracking_event_offline", { ...args, p_action_id: p.clientActionId })
    : await db.rpc("append_tracking_event", args);
  if (error || !eventId)
    return { ok: false as const, message: "The scan could not be recorded. Check your assignment or delivery code." };
  // The event is committed. The durable outbox retries if a provider is unavailable.
  try {
    const result = await notify(eventId);
    if (result.complete)
      await adminDb()
        .from("notification_outbox")
        .update({ completed_at: new Date().toISOString() })
        .eq("event_id", eventId);
  } catch (err) {
    console.error(
      JSON.stringify({ level: "error", msg: "notify_scan_failed", eventId, error: (err as Error).message }),
    );
  }
  revalidatePath(`/app/shipments/${p.shipmentId}`);
  revalidatePath(`/biz/shipments/${p.shipmentId}`);
  revalidatePath(`/admin/shipments/${p.shipmentId}`);
  return { ok: true as const, eventId };
}

export async function markNotificationsRead(ids?: string[]) {
  const session = await getPortalSession();
  if (session.kind !== "user") return { ok: false as const };
  if (ids && (ids.length > 100 || ids.some((id) => !z.uuid().safeParse(id).success))) return { ok: false as const };
  const db = await userDb();
  let query = db
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", session.user.id)
    .is("read_at", null);
  if (ids) query = query.in("id", ids);
  const { error } = await query;
  if (error) return { ok: false as const };
  revalidatePath("/app/notifications");
  return { ok: true as const };
}
