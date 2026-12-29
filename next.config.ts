import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";
import { withSentryConfig } from "@sentry/nextjs/config";

import { securityHeaders } from "./src/lib/security/headers";

const headers = securityHeaders({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  dev: process.env.NODE_ENV === "development",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
});


const nextConfig: NextConfig = {
  // A dedicated dev output directory prevents simultaneous builds or previews
  // from replacing the client reference manifests of a running server.
  distDir: process.env.NEXT_BUILD_DIR || (process.env.NODE_ENV === "development" ? ".next-dev" : ".next"),
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // `radix-ui` is a barrel of every primitive; without this, one <Slot> pulls them all
    // into the client bundle.
    optimizePackageImports: ["radix-ui", "lucide-react", "motion"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // 72 for full-bleed hero photos (smaller files, no visible loss under the overlay); 75 default.
    qualities: [72, 75],
    // Resizing a photo to AVIF takes seconds; the default keeps the result for 60 s only.
    // A replaced photo under the same file name can take this long to appear: rename it instead.
    minimumCacheTTL: 7 * 24 * 60 * 60,
    remotePatterns: [
      // Supabase Storage public/signed URLs.
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers },
      {
        // Files in /public are sent with max-age=0 unless told otherwise.
        source: "/:dir(images|brand|icons)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

// Serwist builds the service worker with webpack, so production builds use
// `next build` (not --turbopack). It is disabled in `next dev`.
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  register: false, // registered by PwaProvider so we control the update flow
  cacheOnNavigation: true,
  reloadOnOnline: false,
  disable: process.env.NODE_ENV === "development",
  additionalPrecacheEntries: [{ url: "/~offline", revision: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()) }],
});

// Sentry only uploads source maps when SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are
// set (Vercel build); otherwise the build is unchanged apart from the runtime SDK.
const sentryUpload = Boolean(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT);

export default withSentryConfig(withSerwist(nextConfig), {
  org: process.env.SENTRY_ORG || undefined,
  project: process.env.SENTRY_PROJECT || undefined,
  authToken: process.env.SENTRY_AUTH_TOKEN || undefined,
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { disable: !sentryUpload, deleteSourcemapsAfterUpload: true },
  widenClientFileUpload: sentryUpload,
});
