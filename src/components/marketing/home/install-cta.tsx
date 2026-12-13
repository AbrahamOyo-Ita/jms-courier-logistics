"use client";

import dynamic from "next/dynamic";
import { Download } from "lucide-react";

const InstallAppButton = dynamic(() => import("@/components/pwa/install-prompt").then((m) => m.InstallAppButton), {
  ssr: false,
  loading: () => <span className="block h-14 w-48" aria-hidden />,
});

/** Triggers the PWA install flow (iOS: the Add to Home Screen guide). Hidden once installed. */
export function InstallCta() {
  return (
    <InstallAppButton size="lg">
      <Download aria-hidden />
      Install app
    </InstallAppButton>
  );
}
