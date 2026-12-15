"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isShipmentStatus } from "@/lib/tracking/statuses";
import { adminDb } from "@/server/db";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { recordAudit } from "@/server/security/audit";

const schema = z.object({
  status: z.string().refine(isShipmentStatus),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(500),
});

export async function updateNotificationTemplate(input: z.input<typeof schema>) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Check the title and message length." };
  const access = await requireStaffActor(["super_admin", "country_admin"]);
  if (!access.ok) return { ok: false as const, message: access.result.message ?? "Access denied." };
  const db = adminDb();
  const { data: before, error: readError } = await db
    .from("notification_templates")
    .select("title,body")
    .eq("status", parsed.data.status)
    .single();
  if (readError || !before) return { ok: false as const, message: "Template unavailable." };
  const { error } = await db
    .from("notification_templates")
    .update({ title: parsed.data.title, body: parsed.data.body, updated_at: new Date().toISOString() })
    .eq("status", parsed.data.status);
  if (error) return { ok: false as const, message: "Could not save the template." };
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "update_notification_template",
    entityType: "notification_template",
    entityId: parsed.data.status,
    before,
    after: { title: parsed.data.title, body: parsed.data.body },
  });
  revalidatePath("/admin/notification-templates");
  return { ok: true as const };
}
