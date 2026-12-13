import "server-only";

import type { PortalId } from "@/lib/auth/roles";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalSession } from "@/server/auth/session";

export type InAppNotificationItem = {
  id: string;
  eventType: string;
  title: string;
  body: string;
  deepLink: string;
  createdAt: string;
  readAt: string | null;
};

export type NotificationInbox = {
  items: InAppNotificationItem[];
  isPreview: boolean;
  unavailable: boolean;
};

export async function getUnreadNotificationCount(userId: string, portal: PortalId): Promise<number> {
  if (!supabaseEnv()) return 0;
  try {
    const supabase = await getSupabaseServerClient();
    const { count, error } = await supabase
      .from("in_app_notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("portal", portal)
      .is("read_at", null);
    return error ? 0 : (count ?? 0);
  } catch {
    return 0;
  }
}

export async function getNotificationInbox(portal: PortalId): Promise<NotificationInbox> {
  const session = await getPortalSession();
  if (session.kind !== "user" || !supabaseEnv()) {
    return { items: [], isPreview: session.kind !== "user", unavailable: false };
  }

  try {
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase
      .from("in_app_notifications")
      .select("id,event_type,title,body,deep_link,created_at,read_at")
      .eq("user_id", session.user.id)
      .eq("portal", portal)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) return { items: [], isPreview: false, unavailable: true };
    return {
      items: (data ?? []).map((row) => ({
        id: row.id,
        eventType: row.event_type,
        title: row.title,
        body: row.body,
        deepLink: row.deep_link,
        createdAt: row.created_at,
        readAt: row.read_at,
      })),
      isPreview: false,
      unavailable: false,
    };
  } catch {
    return { items: [], isPreview: false, unavailable: true };
  }
}
