import type { captureRouterTransitionStart } from "@sentry/nextjs";

import { pageRequested } from "@/lib/navigation/progress";
import { loadedSentry, loadSentry } from "@/lib/observability/sentry-client";
import { sentryDsn } from "@/lib/observability/sentry-options";

// Zod checks once whether it may compile validators with `new Function`. Our CSP forbids
// that, and Chrome logs the attempt as a policy violation on every page: tell it not to try.
const zod = globalThis as { __zod_globalConfig?: { jitless?: boolean } };
(zod.__zod_globalConfig ??= {}).jitless = true;

/**
 * Browser error monitoring, off the critical path. Importing the Sentry SDK eagerly here
 * put ~70 kB in the bundle every page evaluates before it becomes interactive. Now:
 * - without NEXT_PUBLIC_SENTRY_DSN nothing is downloaded;
 * - with it, the SDK starts once the browser is idle after the first paint. Errors caught
 *   before then by error boundaries still reach Sentry: reportError loads it on demand.
 *
 * No session replay: it would record customers' addresses and phone numbers on booking screens.
 */
if (sentryDsn && typeof window !== "undefined") {
  const start = () => void loadSentry();
  if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 4000 });
  else setTimeout(start, 2000);
}

type TransitionArgs = Parameters<typeof captureRouterTransitionStart>;

export function onRouterTransitionStart(...args: TransitionArgs) {
  pageRequested(args[0]);
  loadedSentry()?.captureRouterTransitionStart(...args);
}
