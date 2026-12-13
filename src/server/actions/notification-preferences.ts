"use server";

import type { Json } from "@/lib/supabase/database.types";
import type { PortalId } from "@/lib/auth/roles";
import { notificationPreferencesSchema, normalizeNotificationPreferences, type NotificationPreferences } from "@/lib/notifications/preferences";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalSession } from "@/server/auth/session";

export type SaveNotificationPreferencesResult = {
  ok: boolean;
  persistence: "account" | "device";
  message?: string;
  preferences?: NotificationPreferences;
};

/** Persist to the signed-in account, or signal a local-only save in dev preview. */
export async function saveNotificationPreferences(
  portal: PortalId,
  value: unknown,
): Promise<SaveNotificationPreferencesResult> {
  const parsed = notificationPreferencesSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, persistence: "account", message: "Some notification settings were invalid. Review them and try again." };
  }

  const preferences = normalizeNotificationPreferences(parsed.data);
  const session = await getPortalSession();
  if (session.kind !== "user") return { ok: true, persistence: "device", preferences };

  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("notification_preferences").upsert(
    {
      user_id: session.user.id,
      portal,
      preferences: preferences as unknown as Json,
    },
    { onConflict: "user_id,portal" },
  );

  if (error) {
    return { ok: false, persistence: "account", message: "We couldn't save these settings to your account. Your local changes are still available on this device." };
  }

  return { ok: true, persistence: "account", preferences };
}
