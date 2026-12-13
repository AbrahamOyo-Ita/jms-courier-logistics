import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ...(process.env.NODE_ENV === "development" ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
  // Camera for scanning/POD/KYC, geolocation for riders; nothing else.
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(self)" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Arena's live-preview proxy uses per-sandbox e2b.app hosts in development.
  allowedDevOrigins: ["*.e2b.app"],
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
      { source: "/:path*", headers: securityHeaders },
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

export default withSerwist(nextConfig);
