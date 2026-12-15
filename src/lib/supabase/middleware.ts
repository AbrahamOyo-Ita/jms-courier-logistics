import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { ANONYMOUS, type AccessContext } from "@/lib/auth/access";
import { portalForPath } from "@/lib/auth/roles";
import { contextFromUser } from "@/lib/auth/context";
import { DEV_PERSONA_COOKIE, devPersonaContext, devPreviewAllowed } from "@/lib/auth/dev-personas";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

export type SessionResult = {
  response: NextResponse;
  ctx: AccessContext;
  source: "supabase" | "dev-preview" | "none";
};

/** Supabase auth cookies are named sb-<project>-auth-token(.N). */
function hasAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
}

/**
 * Refreshes the Supabase session cookie and works out who is asking. Without Supabase
 * (or without a session) in dev preview, the persona cookie decides (see dev-personas).
 */
export async function updateSession(request: NextRequest): Promise<SessionResult> {
  let response = NextResponse.next({ request });
  const env = supabaseEnv();
  const dev = devPreviewAllowed();
  const devCtx = () => devPersonaContext(request.cookies.get(DEV_PERSONA_COOKIE)?.value);

  // Without Supabase, portals preview as "every role" (as in Phase 0); everywhere else
  // you are signed out unless a persona cookie is set (so /login etc. stay reachable).
  const usePersona =
    dev && (request.cookies.has(DEV_PERSONA_COOKIE) || portalForPath(request.nextUrl.pathname) !== null);
  if (!env) return { response, ctx: usePersona ? devCtx() : ANONYMOUS, source: usePersona ? "dev-preview" : "none" };
  if (!hasAuthCookie(request)) {
    // Only honour a persona when one is explicitly chosen, so a configured dev project
    // still shows the real signed-out experience by default.
    const chosen = dev && request.cookies.has(DEV_PERSONA_COOKIE);
    return { response, ctx: chosen ? devCtx() : ANONYMOUS, source: chosen ? "dev-preview" : "none" };
  }

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser() revalidates the token with Supabase Auth (getSession() would trust the cookie),
  // and returns fresh app_metadata, so role and approval changes apply on the next request.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { response, ctx: ANONYMOUS, source: "none" };
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return { response, ctx: contextFromUser(data.user, aal?.currentLevel), source: "supabase" };
}
