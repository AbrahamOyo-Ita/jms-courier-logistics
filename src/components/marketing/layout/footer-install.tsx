"use client";

import dynamic from "next/dynamic";
import { Download } from "lucide-react";

// The install flow depends on browser-only state (beforeinstallprompt, standalone).
const InstallAppButton = dynamic(() => import("@/components/pwa/install-prompt").then((m) => m.InstallAppButton), {
  ssr: false,
  loading: () => <span className="block h-11 w-52" aria-hidden />,
});

export function FooterInstall() {
  return (
    <InstallAppButton variant="glass">
      <Download aria-hidden />
      Install the JMS app
    </InstallAppButton>
  );
}
