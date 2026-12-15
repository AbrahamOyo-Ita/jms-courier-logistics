import { redirect } from "next/navigation";

import { accessiblePortals, decideAccess } from "@/lib/auth/access";
import { PORTALS, type PortalId } from "@/lib/auth/roles";
import { getPortalSession, requestPath } from "@/server/auth/session";
import { AppShell } from "@/components/portal/app-shell";
import { userDb } from "@/server/db";
import { PortalThemeProvider, PortalThemeScript } from "@/components/portal/portal-theme";

/**
 * Shared server layout for every portal. The middleware already enforced access
 * (src/lib/auth/access.ts); this re-checks it on the server so a misconfigured matcher
 * can never expose a portal, and the database enforces it again with RLS.
 */
export async function PortalLayout({ portal, children }: { portal: PortalId; children: React.ReactNode }) {
  const session = await getPortalSession();
  const path = (await requestPath()) ?? PORTALS[portal].basePath;
  const decision = decideAccess(path, session.ctx);
  if (decision.action === "redirect") redirect(decision.to);
  if (session.kind === "anonymous") redirect(`/login?next=${encodeURIComponent(path)}`);

  const { user, ctx } = session;
  let unread = 0;
  if (session.kind === "user" && portal === "app") {
    const db = await userDb();
    const { count } = await db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null);
    unread = count ?? 0;
  }
  return (
    <>
      <PortalThemeScript />
      <PortalThemeProvider>
        <AppShell
          portal={portal}
          roles={user.roles}
          portals={accessiblePortals(ctx)}
          userName={user.name ?? user.email}
          devPreview={session.kind === "dev-preview"}
          unread={unread}
        >
          {children}
        </AppShell>
      </PortalThemeProvider>
    </>
  );
}
