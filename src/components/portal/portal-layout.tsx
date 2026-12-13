import { redirect } from "next/navigation";

import { PORTALS, homePortal, portalsForRoles, type PortalId } from "@/lib/auth/roles";
import { getPortalSession } from "@/server/auth/session";
import { getUnreadNotificationCount } from "@/server/notifications/inbox";
import { AppShell } from "@/components/portal/app-shell";
import { PortalThemeProvider, PortalThemeScript } from "@/components/portal/portal-theme";

/**
 * Shared server layout for every portal. Sends anonymous users to login and users
 * without a role for this portal to their own home portal. Approval-status guards
 * for partners and merchants are added in Phase 2 (middleware + RLS).
 */
export async function PortalLayout({ portal, children }: { portal: PortalId; children: React.ReactNode }) {
  const session = await getPortalSession();
  if (session.kind === "anonymous") redirect(`/login?next=${encodeURIComponent(PORTALS[portal].basePath)}`);

  const { user } = session;
  const portals = portalsForRoles(user.roles);
  if (!portals.includes(portal)) redirect(PORTALS[homePortal(user.roles)].basePath);
  const unread = session.kind === "user" ? await getUnreadNotificationCount(user.id, portal) : 0;

  return (
    <>
      <PortalThemeScript />
      <PortalThemeProvider>
        <AppShell
          portal={portal}
          roles={user.roles}
          portals={portals}
          userName={user.name ?? user.email}
          unread={unread}
          devPreview={session.kind === "dev-preview"}
        >
          {children}
        </AppShell>
      </PortalThemeProvider>
    </>
  );
}
