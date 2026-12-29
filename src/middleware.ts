import { NextResponse, type NextRequest } from "next/server";

import { decideAccess, needsSession } from "@/lib/auth/access";
import { updateSession } from "@/lib/supabase/middleware";

/** Header the portal layouts read to re-check access server-side (defence in depth). */
const PATHNAME_HEADER = "x-jms-pathname";

export async function middleware(request: NextRequest) {
  request.headers.set(PATHNAME_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  // Static marketing pages are the same for everyone: no session lookup, no Supabase call.
  if (!needsSession(request.nextUrl.pathname)) return NextResponse.next({ request });
  const { response, ctx } = await updateSession(request);
  const decision = decideAccess(request.nextUrl.pathname + request.nextUrl.search, ctx);
  if (decision.action === "allow") return response;

  const redirect = NextResponse.redirect(new URL(decision.to, request.url));
  // Keep any refreshed auth cookies.
  for (const c of response.cookies.getAll()) redirect.cookies.set(c);
  return redirect;
}

export const config = {
  matcher: [
    // Skip static assets, images, the service worker, manifest, icons, the OG renderer
    // webhook endpoints, the public API and the webhook worker (they authenticate themselves).
    "/((?!_next/static|_next/image|sw.js|swe-worker-.*|manifest.webmanifest|icon.png|icons/|brand/|og|api/hooks/|api/v1/|api/webhooks/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|json)$).*)",
  ],
};
