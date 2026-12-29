import type * as SentryNext from "@sentry/nextjs";

import { sentryBaseOptions, sentryDsn } from "./sentry-options";

/**
 * Loads and starts the browser Sentry SDK on demand (~70 kB of JavaScript kept off the
 * critical path). Resolves to null when NEXT_PUBLIC_SENTRY_DSN is not set, in which case
 * nothing is downloaded.
 */
type SentryModule = typeof SentryNext;

let sentry: SentryModule | null = null;
let loading: Promise<SentryModule | null> | null = null;

export function loadSentry(): Promise<SentryModule | null> {
  if (!sentryDsn) return Promise.resolve(null);
  loading ??= import("@sentry/nextjs").then((mod) => {
    mod.init(sentryBaseOptions);
    sentry = mod;
    return mod;
  });
  return loading;
}

/** The SDK if it has already loaded, for hot paths that must not trigger a download. */
export function loadedSentry(): SentryModule | null {
  return sentry;
}
