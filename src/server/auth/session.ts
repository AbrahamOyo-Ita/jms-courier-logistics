import "server-only";

import { cache } from "react";
import { connection } from "next/server";

import { ROLES, isRole, type Role } from "@/lib/auth/roles";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string | null;
  name: string | null;
  roles: Role[];
};

export type PortalSession =
  | { kind: "user"; user: SessionUser }
  | { kind: "anonymous" }
  /**
   * Local development without Supabase or without a signed-in user: every portal can be
   * previewed so the app shell can be built and reviewed. Never returned in production.
   */
  | { kind: "dev-preview"; user: SessionUser };

/**
 * Roles come from `app_metadata.roles`, which only the service role can write (set by
 * staff invites and approvals in Phase 2). `user_metadata` is user-editable and is
 * never trusted for authorisation.
 */
function rolesFrom(appMetadata: Record<string, unknown> | undefined): Role[] {
  const raw = appMetadata?.roles;
  return Array.isArray(raw) ? raw.filter(isRole) : [];
}

export const getPortalSession = cache(async (): Promise<PortalSession> => {
  // Sessions are per request: never let a portal page be prerendered at build time.
  await connection();
  const devPreview = (): PortalSession => ({
    kind: "dev-preview",
    user: { id: "dev-preview", email: null, name: "Dev preview", roles: [...ROLES] },
  });
  // Dev preview: `next dev`, or a local/CI production build with PORTAL_DEV_PREVIEW=true
  // (used by e2e). Never on a Vercel production deployment.
  const isDev =
    process.env.NODE_ENV !== "production" ||
    (process.env.PORTAL_DEV_PREVIEW === "true" && process.env.VERCEL_ENV !== "production");

  if (!supabaseEnv()) return isDev ? devPreview() : { kind: "anonymous" };

  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return isDev ? devPreview() : { kind: "anonymous" };

  const u = data.user;
  const roles = rolesFrom(u.app_metadata);
  return {
    kind: "user",
    user: {
      id: u.id,
      email: u.email ?? null,
      name: (u.user_metadata?.full_name as string | undefined) ?? null,
      // Signed-in users with no assigned role are customers.
      roles: roles.length ? roles : ["customer"],
    },
  };
});
