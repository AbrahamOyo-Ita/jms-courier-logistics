"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

export async function markContactHandled(formData: FormData) {
  const parsed = z.string().uuid().safeParse(formData.get("id"));
  if (!parsed.success) return;
  const access = await requireStaffActor(["super_admin", "support_agent"]);
  if (!access.ok) return;
  const scope = await getAdminScope();
  if (!scope.available) return;
  const db = adminDb();
  const { data: before, error } = await db.from("contact_messages").select("id,tracking_id,handled_at,topic").eq("id", parsed.data).maybeSingle();
  if (error || !before || before.handled_at) return;
  // Country-scoped agents only handle messages with a shipment in their origin scope.
  if (scope.originCities) {
    if (!before.tracking_id || scope.originCities.length === 0) return;
    const { data: shipment } = await db.from("shipments").select("id").eq("tracking_id", before.tracking_id).in("origin_city_id", scope.originCities).maybeSingle();
    if (!shipment) return;
  }
  const handledAt = new Date().toISOString();
  const { error: updateError } = await db.from("contact_messages").update({ handled_at: handledAt }).eq("id", before.id).is("handled_at", null);
  if (updateError) throw new Error("Could not mark the message handled.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "contact_handled", entityType: "contact_message", entityId: before.id, before: { handled_at: null }, after: { handled_at: handledAt } });
  revalidatePath("/admin/support");
}
