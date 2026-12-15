import { NextResponse, type NextRequest } from "next/server";

import { safeNext } from "@/lib/auth/access";
import { redirectAfterSignIn } from "@/lib/auth-flows/session-redirect.server";
import { authConfigured } from "@/server/auth/availability";
import { userDb } from "@/server/db";
import { recordAuthEvent } from "@/server/security/audit";

/** OAuth return (Google). Exchanges the PKCE code for a session, then routes the person on. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const go = (path: string) => NextResponse.redirect(new URL(path, request.url), { status: 303 });

  if (!authConfigured()) return go("/login?error=unavailable");
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (!code || url.searchParams.get("error")) {
    const back = new URLSearchParams({ error: "oauth_failed" });
    if (next) back.set("next", next);
    return go(`/login?${back.toString()}`);
  }

  const supabase = await userDb();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    await recordAuthEvent({ event: "sign_in_failed", meta: { method: "oauth:google", code: error?.code ?? null } });
    const back = new URLSearchParams({ error: "oauth_failed" });
    if (next) back.set("next", next);
    return go(`/login?${back.toString()}`);
  }
  await recordAuthEvent({
    event: "sign_in",
    userId: data.user.id,
    email: data.user.email,
    meta: { method: "oauth:google" },
  });
  return go(await redirectAfterSignIn(supabase, data.user, next));
}
