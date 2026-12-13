import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Skip static assets, images, the service worker, manifest and icons.
    "/((?!_next/static|_next/image|sw.js|swe-worker-.*|manifest.webmanifest|icon.png|icons/|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
  ],
};
