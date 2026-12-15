"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { PwaProvider } from "@/components/pwa/pwa-provider";
import dynamic from "next/dynamic";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { useHtmlDark } from "@/components/providers/html-dark";

// Install UI is never needed for first paint; load it after hydration.
const InstallPrompt = dynamic(() => import("@/components/pwa/install-prompt").then((m) => m.InstallPrompt), {
  ssr: false,
});
const AnalyticsConsent = dynamic(() => import("@/components/analytics/analytics-consent").then((m) => m.AnalyticsConsent), {
  ssr: false,
});
const IosInstallGuide = dynamic(() => import("@/components/pwa/install-prompt").then((m) => m.IosInstallGuide), {
  ssr: false,
});

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Mobile networks drop often; retry gently, never on 4xx.
        retry: (count, error) => {
          const status = (error as { status?: number } | null)?.status;
          if (status && status >= 400 && status < 500) return false;
          return count < 2;
        },
        refetchOnWindowFocus: true,
      },
    },
  });
}

function ThemedToaster() {
  const dark = useHtmlDark();
  return <Toaster dark={dark} />;
}

/**
 * Client providers shared by every route group.
 * `MotionConfig reducedMotion="user"` makes every `motion` animation honour
 * prefers-reduced-motion (transforms are skipped, opacity is kept).
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <PwaProvider>
          <TooltipProvider delayDuration={300}>
            {children}
            <InstallPrompt />
            <IosInstallGuide />
            <AnalyticsConsent />
            <ThemedToaster />
          </TooltipProvider>
        </PwaProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
