import { PORTALS, type PortalId } from "@/lib/auth/roles";
import { getPortalSession } from "@/server/auth/session";
import { getNotificationPreferencesForPortal } from "@/server/notifications/preferences";

import { NotificationPreferencesForm } from "./settings-form";

export async function NotificationSettingsPage({ portal }: { portal: PortalId }) {
  const [session, preferences] = await Promise.all([getPortalSession(), getNotificationPreferencesForPortal(portal)]);
  return (
    <NotificationPreferencesForm
      portal={portal}
      portalLabel={PORTALS[portal].label}
      initialPreferences={preferences}
      localOnly={session.kind !== "user"}
    />
  );
}
