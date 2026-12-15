import * as Sentry from "@sentry/nextjs";

/**
 * Report an error caught by an error boundary. Always logs to the console as well, so the
 * error stays visible when Sentry is not configured.
 */
export function reportError(error: unknown, context?: Record<string, unknown>) {
  console.error(error);
  Sentry.captureException(error, context ? { extra: context } : undefined);
}
