import type { Metadata } from "next";

import { brand } from "@/lib/config/brand";
import { Logo } from "@/components/brand/logo";
import { EmptyState } from "@/components/ui/empty-state";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = {
  title: "You're offline",
  robots: { index: false },
};

/** Precached by the service worker and shown when a page can't load offline. */
export default function OfflinePage() {
  return (
    <main id="main" className="grid min-h-svh place-items-center bg-slate-50 p-3 pt-safe pb-safe">
      <section className="flex w-full max-w-2xl flex-col items-center gap-5 rounded-4xl bg-card p-4 shadow-soft sm:p-8">
        <Logo className="h-9 dark:hidden" />
        <Logo tone="white" className="hidden h-9 dark:block" />
        <EmptyState
          variant="offline"
          size={320}
          title="You're offline"
          description="This page isn't saved on your device yet. Pages you opened recently may still work without a connection."
          action={<RetryButton />}
          className="w-full border-transparent bg-transparent shadow-none"
        />
        <p className="text-sm text-muted-foreground">{brand.tagline}</p>
      </section>
    </main>
  );
}
