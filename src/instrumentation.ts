import * as Sentry from "@sentry/nextjs";

import { sentryBaseOptions } from "@/lib/observability/sentry-options";

/**
 * Next.js instrumentation hook: starts Sentry on the server and edge runtimes, and warns
 * once at boot about missing production configuration (src/server/config/readiness.ts).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(sentryBaseOptions);
  }
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logReadinessAtBoot } = await import("@/server/config/readiness");
    logReadinessAtBoot();
  }
}

export const onRequestError = Sentry.captureRequestError;
