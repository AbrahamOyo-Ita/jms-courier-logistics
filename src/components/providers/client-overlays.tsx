"use client";

import { MotionConfig } from "motion/react";

import { AnalyticsConsent } from "@/components/analytics/analytics-consent";
import { InstallPrompt, IosInstallGuide } from "@/components/pwa/install-prompt";

/** Loaded once the browser is idle by AppProviders (next/dynamic, ssr: false). */
export default function ClientOverlays() {
  return (
    <MotionConfig reducedMotion="user">
      <InstallPrompt />
      <IosInstallGuide />
      <AnalyticsConsent />
    </MotionConfig>
  );
}
