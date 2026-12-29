import { NextResponse, type NextRequest } from "next/server";

import { safeNext } from "@/lib/auth/access";
import { confirmFixedDestination, parseEmailOtpType } from "@/lib/auth-flows/flows";
import { redirectAfterSignIn } from "@/lib/auth-flows/session-redirect.server";
import { authConfigured } from "@/server/auth/availability";
import { userDb } from "@/server/db";
import { recordAuthEvent } from "@/server/security/audit";

/**
 * Email links (signup confirmation, password recovery, staff invites, email change).
 * The Supabase email templates link here with `token_hash` and `type`:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<type>&next=…
 * Verifying the hash on our server sets the session cookies, then we route the person on.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const go = (path: string) => NextResponse.redirect(new URL(path, request.url), { status: 303 });

  if (!authConfigured()) return go("/login?error=unavailable");

  const tokenHash = url.searchParams.get("token_hash");
  const type = parseEmailOtpType(url.searchParams.get("type"));
  const next = safeNext(url.searchParams.get("next"));
  if (!tokenHash || !type) return go("/login?error=link_expired");

  const supabase = await userDb();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.user) {
    console.info(JSON.stringify({ level: "info", msg: "email_link_rejected", type, code: error?.code ?? null }));
    return go("/login?error=link_expired");
  }

  if (type === "signup" || type === "magiclink" || type === "email") {
    await recordAuthEvent({
      event: "sign_in",
      userId: data.user.id,
      email: data.user.email,
      meta: { method: `email_link:${type}` },
    });
  }

  const fixed = confirmFixedDestination(type);
  if (fixed) return go(fixed);
  return go(await redirectAfterSignIn(supabase, data.user, next));
}
