import { NextResponse, type NextRequest } from "next/server";

import { DEV_PERSONA_COOKIE } from "@/lib/auth/dev-personas";
import { authConfigured } from "@/server/auth/availability";
import { userDb } from "@/server/db";
import { recordAuthEvent } from "@/server/security/audit";

/**
 * Sign out (POST only, so a link or prefetch can never sign anyone out). Same-origin
 * check guards against cross-site form posts.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (authConfigured()) {
    const supabase = await userDb();
    const { data } = await supabase.auth.getUser();
    // Local scope: this device only ("sign out other devices" lives in account security).
    await supabase.auth.signOut({ scope: "local" });
    if (data.user) await recordAuthEvent({ event: "sign_out", userId: data.user.id, email: data.user.email });
  }

  const res = NextResponse.redirect(new URL("/", request.url), { status: 303 });
  // Dev preview persona (local only) is a sign-in too: clear it.
  if (request.cookies.has(DEV_PERSONA_COOKIE)) res.cookies.delete(DEV_PERSONA_COOKIE);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export function GET() {
  return new NextResponse("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
}
