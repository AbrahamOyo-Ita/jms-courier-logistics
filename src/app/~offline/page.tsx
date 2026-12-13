import type { Metadata } from "next";
import { CloudOff } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { Logo } from "@/components/brand/logo";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = {
  title: "You're offline",
  robots: { index: false },
};

/** Precached by the service worker and shown when a page can't load offline. */
export default function OfflinePage() {
  return (
    <main id="main" className="grid min-h-svh place-items-center bg-slate-50 p-3 pt-safe pb-safe">
      <section className="relative flex w-full max-w-lg flex-col items-center gap-6 overflow-hidden rounded-4xl bg-navy-900 px-6 py-12 text-center text-white sm:px-10">
        <div aria-hidden className="absolute -top-24 -right-24 size-64 rounded-full bg-blue-700/40 blur-3xl" />
        <Logo tone="white" className="relative h-10" />
        <span className="relative grid size-16 place-items-center rounded-full bg-white/10">
          <CloudOff className="size-7 text-gold-400" aria-hidden />
        </span>
        <div className="relative flex flex-col gap-2">
          <h1 className="text-title font-bold">You&apos;re offline</h1>
          <p className="text-white/75">
            This page isn&apos;t saved on your device yet. Pages you opened recently still work without a connection.
          </p>
        </div>
        <RetryButton />
        <p className="relative text-sm text-white/60">{brand.tagline}</p>
      </section>
    </main>
  );
}
