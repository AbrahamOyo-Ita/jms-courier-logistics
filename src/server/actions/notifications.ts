"use server";

import { z } from "zod";

import type { PortalId } from "@/lib/auth/roles";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalSession } from "@/server/auth/session";

const portalSchema = z.enum(["app", "biz", "rider", "partner", "admin"]);
const idSchema = z.string().uuid();

export async function markNotificationRead(portalValue: PortalId, idValue: string) {
  const portal = portalSchema.safeParse(portalValue);
  const id = idSchema.safeParse(idValue);
  if (!portal.success || !id.success) return { ok: false };

  const session = await getPortalSession();
  if (session.kind !== "user") return { ok: false };
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("in_app_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", session.user.id)
    .eq("portal", portal.data)
    .is("read_at", null);
  return { ok: !error };
}

export async function markAllNotificationsRead(portalValue: PortalId) {
  const portal = portalSchema.safeParse(portalValue);
  if (!portal.success) return { ok: false };

  const session = await getPortalSession();
  if (session.kind !== "user") return { ok: false };
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("in_app_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", session.user.id)
    .eq("portal", portal.data)
    .is("read_at", null);
  return { ok: !error };
}
