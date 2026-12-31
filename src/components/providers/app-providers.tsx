"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { NavigationProgress } from "@/components/providers/navigation-progress";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

/**
 * Install prompt, iOS install guide and analytics consent load as a separate chunk once
 * the browser is idle, and the toaster as its own chunk right after hydration, instead of
 * weighing on every page's startup JavaScript (Lighthouse TBT).
 */
const ClientOverlays = dynamic(() => import("@/components/providers/client-overlays"), { ssr: false });
const AppToaster = dynamic(() => import("@/components/providers/app-toaster"), { ssr: false });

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

/** The overlays, once the browser has finished starting the page (or after 3 s at the latest). */
function IdleOverlays() {
  const [idle, setIdle] = React.useState(false);
  React.useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(() => setIdle(true), 1500);
    return () => clearTimeout(t);
  }, []);
  return idle ? <ClientOverlays /> : null;
}

/**
 * Client providers shared by every route group. Kept lean: whatever is imported here is
 * evaluated on every page before it becomes interactive. Animated screens wrap
 * themselves in `MotionConfig reducedMotion="user"` (app shell, install prompt).
 *
 * None of these may hold state that changes after the page opens: a new context value here makes
 * React rebuild every section that is not interactive yet, in one blocking pass.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <PwaProvider>
        <TooltipProvider delayDuration={300}>
          {children}
          <React.Suspense>
            <NavigationProgress />
          </React.Suspense>
          <AppToaster />
          <IdleOverlays />
        </TooltipProvider>
      </PwaProvider>
    </QueryClientProvider>
  );
}
