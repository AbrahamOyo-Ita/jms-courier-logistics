/**
 * Shared Sentry settings (CLAUDE.md §A4 observability). Sentry stays off until
 * NEXT_PUBLIC_SENTRY_DSN is set, so local runs and previews without keys send nothing.
 *
 * Privacy: no default PII (IP addresses, cookies, request bodies). Tracking IDs in URLs
 * are fine to keep: they are what support staff search by.
 */
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

export const sentryBaseOptions = {
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || undefined,
  sendDefaultPii: false,
  // 10% of requests traced in production keeps the free quota; everything in previews.
  tracesSampleRate: (process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV) === "production" ? 0.1 : 1,
};
