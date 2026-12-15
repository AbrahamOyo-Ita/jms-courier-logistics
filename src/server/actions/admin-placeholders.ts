"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import registry from "@/content/placeholder-registry.json";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

/**
 * Confirm the real value for a "[PLACEHOLDER: …]" token. The public site shows the value
 * in place of the tag from the next page load. Every change is audited.
 */
const KNOWN = new Set(registry.map((r) => r.token));
type Result = { ok: true; message: string } | { ok: false; message: string };

export async function setPlaceholderValue(input: unknown): Promise<Result> {
  const parsed = z.object({ token: z.string().max(200), value: z.string().trim().max(2000) }).safeParse(input);
  if (!parsed.success || !KNOWN.has(parsed.data.token)) return { ok: false, message: "Unknown placeholder." };
  if (/\[PLACEHOLDER/i.test(parsed.data.value)) return { ok: false, message: "Enter the real value, not a placeholder." };
  const access = await requireStaffActor(["super_admin", "country_admin"]);
  if (!access.ok) return { ok: false, message: "Content editor access required." };
  const db = adminDb();
  const { data: before } = await db.from("placeholder_values").select("value").eq("token", parsed.data.token).maybeSingle();
  if (!parsed.data.value) {
    const { error } = await db.from("placeholder_values").delete().eq("token", parsed.data.token);
    if (error) return { ok: false, message: "Could not clear it." };
  } else {
    const { error } = await db.from("placeholder_values").upsert({
      token: parsed.data.token, value: parsed.data.value, updated_by: access.actor.id, updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, message: "Could not save it." };
  }
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles,
    action: parsed.data.value ? "placeholder_confirmed" : "placeholder_cleared",
    entityType: "placeholder_value", entityId: parsed.data.token, before, after: { value: parsed.data.value || null } });
  revalidatePath("/", "layout");
  return { ok: true, message: parsed.data.value ? "Saved. The site now shows this instead of the placeholder." : "Cleared. The placeholder tag shows again." };
}
