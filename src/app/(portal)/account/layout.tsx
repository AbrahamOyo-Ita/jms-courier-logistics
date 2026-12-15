import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { homePath } from "@/lib/auth/access";
import { portalForPath } from "@/lib/auth/roles";
import { getPortalSession, requestPath } from "@/server/auth/session";
import { PortalLayout } from "@/components/portal/portal-layout";

export const metadata: Metadata = { title: { template: "%s · Account", default: "Account" }, robots: { index: false } };

/**
 * /account/* renders inside the app shell of the user's home portal (admin for staff,
 * business for merchants, and so on). The middleware already requires a session here;
 * PortalLayout re-checks access on the server.
 */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getPortalSession();
  if (session.kind === "anonymous") {
    redirect(`/login?next=${encodeURIComponent((await requestPath()) ?? "/account/security")}`);
  }
  const portal = portalForPath(homePath(session.ctx)) ?? "app";
  return <PortalLayout portal={portal}>{children}</PortalLayout>;
}
