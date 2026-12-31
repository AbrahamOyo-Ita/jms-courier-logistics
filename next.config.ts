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
  // `pnpm site` has its own: each build folder holds generated route types, and those of two
  // folders contradict each other as soon as a page is added.
  typescript: { tsconfigPath: process.env.NEXT_TSCONFIG || "tsconfig.json" },
  reactStrictMode: true,
  poweredByHeader: false,
  // Printed labels read the logo from disk (server/documents/labels.tsx).
  outputFileTracingIncludes: { "/api/**/*": ["./public/brand/jms-logo.png"] },
  experimental: {
    // `radix-ui` is a barrel of every primitive; without this, one <Slot> pulls them all
    // into the client bundle.
    optimizePackageImports: ["radix-ui", "lucide-react", "motion"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // 72 for full-bleed hero photos (smaller files, no visible loss under the overlay); 75 default.
    qualities: [72, 75],
    remotePatterns: [
      // Supabase Storage public/signed URLs.
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers },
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

const finished = () =>
  withSentryConfig(withSerwist(nextConfig), {
    org: process.env.SENTRY_ORG || undefined,
    project: process.env.SENTRY_PROJECT || undefined,
    authToken: process.env.SENTRY_AUTH_TOKEN || undefined,
    silent: !process.env.CI,
    telemetry: false,
    sourcemaps: { disable: !sentryUpload, deleteSourcemapsAfterUpload: true },
    widenClientFileUpload: sentryUpload,
  });

// Both wrappers only matter to a finished build. In `next dev` they would add a step to
// every file it compiles, while someone waits for the page.
export default process.env.NODE_ENV === "development" ? nextConfig : finished();
