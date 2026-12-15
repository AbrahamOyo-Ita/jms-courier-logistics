/**
 * HTTP security headers for every response (Phase 9 security review).
 *
 * The CSP has no nonce: a nonce forces every page to render dynamically, which would
 * throw away the static marketing pages and the A6 performance budget. Inline scripts
 * are therefore allowed ('unsafe-inline' for Next.js's bootstrap and JSON-LD), and the
 * real protection comes from everything else: no third-party script hosts except
 * PostHog's asset CDN, no plugins, no framing, no form posts off-site, and fetch/
 * WebSocket traffic only to the services the app actually uses.
 *
 * Payment checkout is a full-page navigation to Paystack or Flutterwave, which CSP
 * does not restrict, so no payment hosts are listed.
 */

export type CspEnv = {
  supabaseUrl?: string;
  posthogHost?: string;
  dev?: boolean;
  /** The canonical site URL; https sites also upgrade any stray http:// subresource. */
  siteUrl?: string;
};

function origin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/** PostHog serves its lazy-loaded scripts from an assets host next to the ingest host. */
function posthogAssets(host: string | null): string | null {
  if (!host) return null;
  const u = new URL(host);
  const m = u.hostname.match(/^(eu|us)\.i\.posthog\.com$/);
  return m ? `https://${m[1]}-assets.i.posthog.com` : null;
}

export function contentSecurityPolicy(env: CspEnv): string {
  const supabase = origin(env.supabaseUrl) ?? "https://*.supabase.co";
  const supabaseWs = supabase.replace(/^https:/, "wss:");
  const posthog = origin(env.posthogHost || "https://eu.i.posthog.com");
  const posthogCdn = posthogAssets(posthog);
  const sentry = "https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://*.ingest.us.sentry.io";
  const mapbox = "https://api.mapbox.com https://events.mapbox.com https://*.tiles.mapbox.com";

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(env.dev ? ["'unsafe-eval'"] : []), ...(posthogCdn ? [posthogCdn] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supabase, mapbox],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      supabase,
      supabaseWs,
      mapbox,
      sentry,
      ...(posthog ? [posthog] : []),
      ...(posthogCdn ? [posthogCdn] : []),
      ...(env.dev ? ["ws:"] : []),
    ],
    "media-src": ["'self'", "blob:"],
    // Mapbox GL and the barcode decoder run in blob: workers; the service worker is same-origin.
    "worker-src": ["'self'", "blob:"],
    "child-src": ["'self'", "blob:"],
    "frame-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    ...(!env.dev && env.siteUrl?.startsWith("https://") ? { "upgrade-insecure-requests": [] } : {}),
  };
  return Object.entries(directives)
    .map(([k, v]) => (v.length ? `${k} ${v.join(" ")}` : k))
    .join("; ");
}

export function securityHeaders(env: CspEnv): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(env) },
    // Two years, subdomains, preload-ready. Browsers ignore it over plain http (local dev).
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    // Camera for scanning/POD/KYC, geolocation for riders; nothing else.
    { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(self), usb=(), interest-cohort=()" },
  ];
}
