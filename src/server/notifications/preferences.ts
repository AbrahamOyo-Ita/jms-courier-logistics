import "server-only";

import type { PortalId } from "@/lib/auth/roles";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  normalizeNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalSession } from "@/server/auth/session";

/**
 * Load the recipient's saved preferences from trusted server code. `null` means the
 * database could not be checked; notify() fails closed for optional groups in that case.
 * A missing row is different: it means the user has not customized the default settings.
 */
export async function getNotificationPreferencesForUser(
  userId: string,
  portal: PortalId,
): Promise<NotificationPreferences | null> {
  if (!supabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;

  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("notification_preferences")
      .select("preferences")
      .eq("user_id", userId)
      .eq("portal", portal)
      .maybeSingle();

    if (error) return null;
    return data
      ? normalizeNotificationPreferences(data.preferences)
      : normalizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
  } catch {
    return null;
  }
}

/** Load the current signed-in user's preferences for a portal settings page. */
export async function getNotificationPreferencesForPortal(portal: PortalId): Promise<NotificationPreferences> {
  const session = await getPortalSession();
  if (session.kind !== "user") return normalizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);

  try {
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase
      .from("notification_preferences")
      .select("preferences")
      .eq("user_id", session.user.id)
      .eq("portal", portal)
      .maybeSingle();

    if (error || !data) return normalizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
    return normalizeNotificationPreferences(data.preferences);
  } catch {
    return normalizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
  }
}
