"use client";

import dynamic from "next/dynamic";
import { Download } from "lucide-react";
import { useWords } from "@/components/marketing/words";

const InstallAppButton = dynamic(() => import("@/components/pwa/install-prompt").then((m) => m.InstallAppButton), {
  ssr: false,
  // The same pill while the script loads, so the place is never empty.
  loading: () => (
    <span
      aria-hidden
      className="inline-flex h-13 items-center gap-2 rounded-full bg-gold-500 px-6 font-medium text-navy-950 shadow-soft"
    >
      <Download className="size-4" />
      Install app
    </span>
  ),
});

/** Triggers the PWA install flow (iOS: the Add to Home Screen guide). Hidden once installed. */
export function InstallCta() {
  const t = useWords();
  return (
    <InstallAppButton size="lg" variant="gold">
      <Download aria-hidden />
      {t("Install app")}
    </InstallAppButton>
  );
}
