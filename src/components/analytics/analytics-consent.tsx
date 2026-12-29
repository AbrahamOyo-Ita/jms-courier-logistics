"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PostHog } from "posthog-js";

import { Button } from "@/components/ui/button";
import {
  analyticsHost,
  analyticsKey,
  CONSENT_EVENT,
  OPEN_SETTINGS_EVENT,
  readConsent,
  writeConsent,
  type Consent,
} from "@/lib/observability/consent";

/**
 * Product analytics (PostHog), strictly opt-in. Nothing loads, and no banner shows,
 * until NEXT_PUBLIC_POSTHOG_KEY is set. Then:
 * - the banner asks once; "No thanks" is as prominent as "Allow";
 * - PostHog is imported only after "Allow" (it is not in the first-load bundle);
 * - no autocapture of clicks or form fields and no session recording, so addresses,
 *   phone numbers and tracking IDs typed into forms are never sent;
 * - withdrawing consent opts out and clears PostHog's storage.
 */
export function AnalyticsConsent() {
  const key = analyticsKey();
  const pathname = usePathname();
  const [consent, setConsent] = React.useState<Consent | null | "unknown">("unknown");
  const [open, setOpen] = React.useState(false);
  const ph = React.useRef<PostHog | null>(null);

  React.useEffect(() => {
    if (!key) return;
    const c = readConsent();
    setConsent(c);
    setOpen(c === null);
    const onChange = (e: Event) => setConsent((e as CustomEvent<Consent>).detail);
    const onOpen = () => setOpen(true);
    window.addEventListener(CONSENT_EVENT, onChange);
    window.addEventListener(OPEN_SETTINGS_EVENT, onOpen);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onChange);
      window.removeEventListener(OPEN_SETTINGS_EVENT, onOpen);
    };
  }, [key]);

  React.useEffect(() => {
    if (!key) return;
    if (consent === "granted" && !ph.current) {
      void import("posthog-js").then(({ default: posthog }) => {
        posthog.init(key, {
          api_host: analyticsHost(),
          capture_pageview: false,
          capture_pageleave: true,
          autocapture: false,
          disable_session_recording: true,
          disable_surveys: true,
          person_profiles: "identified_only",
          persistence: "localStorage+cookie",
          respect_dnt: true,
        });
        posthog.opt_in_capturing();
        ph.current = posthog;
        posthog.capture("$pageview");
      });
    }
    if (consent === "denied" && ph.current) {
      ph.current.opt_out_capturing();
      ph.current.reset();
      ph.current = null;
    }
  }, [consent, key]);

  // Page views on client-side navigation. Tracking result pages are sent without the ID.
  React.useEffect(() => {
    if (!ph.current) return;
    const path = pathname.replace(/^\/track\/[^/]+/, "/track/[id]");
    ph.current.capture("$pageview", { $current_url: window.location.origin + path });
  }, [pathname]);

  if (!key || !open) return null;

  const choose = (value: Consent) => {
    writeConsent(value);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-50 mx-auto max-w-md rounded-3xl border bg-card p-5 shadow-lg md:bottom-4 md:left-4 md:right-auto md:mx-0"
    >
      <h2 id="consent-title" className="font-display text-base font-bold">
        Help us improve JMS?
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        With your permission we count page visits to see which parts of the site people use. We never record what you
        type. You can change this any time.{" "}
        <Link href="/legal/cookies" className="font-medium text-blue-700 dark:text-highlight underline-offset-4 hover:underline">
          Cookie policy
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => choose("denied")}>
          No thanks
        </Button>
        <Button onClick={() => choose("granted")}>Allow</Button>
      </div>
    </div>
  );
}

/** Footer / policy link that reopens the choice. Hidden while analytics is not set up. */
export function CookieSettingsButton({ className }: { className?: string }) {
  if (!analyticsKey()) return null;
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT))}>
      Cookie settings
    </button>
  );
}
