"use client";

import * as React from "react";
import { MotionConfig } from "motion/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { PwaProvider } from "@/components/pwa/pwa-provider";
import { InstallPrompt, IosInstallGuide } from "@/components/pwa/install-prompt";
import { AnalyticsConsent } from "@/components/analytics/analytics-consent";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { useHtmlDark } from "@/components/providers/html-dark";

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

function ClientOverlays() {
  const dark = useHtmlDark();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  if (!mounted) return null;
  return (
    <>
      <InstallPrompt />
      <IosInstallGuide />
      <AnalyticsConsent />
      <Toaster dark={dark} />
    </>
  );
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
            <ClientOverlays />
          </TooltipProvider>
        </PwaProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
