"use server";

import { revalidatePath } from "next/cache";

import { DEFAULT_LIVE_MAP, liveMapConfigSchema } from "@/lib/network/live-map";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

/** Saves the public site's live map (/admin/live-map). Audited, and live on the next visit. */

type Result = { ok: true; message: string } | { ok: false; message: string };

async function write(config: unknown, action: "live_map_updated" | "live_map_reset"): Promise<Result> {
  const parsed = liveMapConfigSchema.safeParse(config);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the map details." };
  const access = await requireStaffActor(["super_admin", "country_admin"]);
  if (!access.ok) return { ok: false, message: "Only super admins and country admins can change the live map." };
  const db = adminDb();
  const { data: before } = await db.from("live_map_settings").select("config").eq("id", "site").maybeSingle();
  const { error } = await db.from("live_map_settings").upsert({
    id: "site",
    config: parsed.data,
    updated_by: access.actor.id,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, message: "Could not save the map. Has the live map database update been applied?" };
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action,
    entityType: "live_map",
    entityId: "site",
    before: before?.config ?? null,
    after: parsed.data,
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin/live-map");
  return { ok: true, message: "Published. The live map now shows these changes." };
}

export async function saveLiveMap(config: unknown): Promise<Result> {
  return write(config, "live_map_updated");
}

export async function resetLiveMap(): Promise<Result> {
  return write(DEFAULT_LIVE_MAP, "live_map_reset");
}
