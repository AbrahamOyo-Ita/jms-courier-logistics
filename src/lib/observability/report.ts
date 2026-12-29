import { loadSentry } from "./sentry-client";

/**
 * Report an error caught by an error boundary. Always logs to the console as well, so the
 * error stays visible when Sentry is not configured. The SDK loads on demand.
 */
export function reportError(error: unknown, context?: Record<string, unknown>) {
  console.error(error);
  void loadSentry().then((Sentry) => Sentry?.captureException(error, context ? { extra: context } : undefined));
}
