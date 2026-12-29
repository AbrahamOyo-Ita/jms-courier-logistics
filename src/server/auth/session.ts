import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";

import { ANONYMOUS, type AccessContext } from "@/lib/auth/access";
import { contextFromUser } from "@/lib/auth/context";
import {
  DEV_PERSONA_COOKIE,
  DEV_PERSONAS,
  devPersonaContext,
  devPreviewAllowed,
  isDevPersona,
} from "@/lib/auth/dev-personas";
import { portalForPath, type Role } from "@/lib/auth/roles";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string | null;
  name: string | null;
  phone: string | null;
  roles: Role[];
};

export type PortalSession =
  | { kind: "user"; user: SessionUser; ctx: AccessContext }
  | { kind: "anonymous"; ctx: AccessContext }
  /**
   * Local development / e2e without a signed-in Supabase user: the persona cookie picks
   * who you are (src/lib/auth/dev-personas.ts). Never returned on Vercel production.
   */
  | { kind: "dev-preview"; user: SessionUser; ctx: AccessContext; persona: string };

export const getPortalSession = cache(async (): Promise<PortalSession> => {
  // Sessions are per request: never let a portal page be prerendered at build time.
  await connection();
  const dev = devPreviewAllowed();
  const jar = await cookies();
  const devSession = (): PortalSession => {
    const raw = jar.get(DEV_PERSONA_COOKIE)?.value;
    const persona = isDevPersona(raw) ? raw : "all";
    const ctx = devPersonaContext(persona);
    return {
      kind: "dev-preview",
      persona,
      ctx,
      user: {
        id: "dev-preview",
        email: null,
        phone: null,
        name: `Dev preview: ${DEV_PERSONAS[persona].label}`,
        roles: ctx.roles,
      },
    };
  };

  if (!supabaseEnv()) {
    const path = (await headers()).get("x-jms-pathname") ?? "";
    const usePersona = dev && (jar.has(DEV_PERSONA_COOKIE) || portalForPath(path.split("?")[0] ?? "") !== null);
    return usePersona ? devSession() : { kind: "anonymous", ctx: ANONYMOUS };
  }

  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return dev && jar.has(DEV_PERSONA_COOKIE) ? devSession() : { kind: "anonymous", ctx: ANONYMOUS };
  }
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const u = data.user;
  const ctx = contextFromUser(u, aal?.currentLevel);
  return {
    kind: "user",
    ctx,
    user: {
      id: u.id,
      email: u.email ?? null,
      phone: u.phone ? `+${u.phone.replace(/^\+/, "")}` : null,
      name: (u.user_metadata?.full_name as string | undefined) ?? null,
      roles: ctx.roles,
    },
  };
});

/** The path the middleware saw (for server-side re-checks in layouts). */
export async function requestPath(): Promise<string | null> {
  return (await headers()).get("x-jms-pathname");
}
