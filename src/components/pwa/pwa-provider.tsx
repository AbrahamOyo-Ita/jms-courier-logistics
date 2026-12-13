"use client";

import * as React from "react";
import { toast } from "sonner";

import { detectStandalone, isIos, isIosSafari } from "@/lib/pwa/platform";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaContextValue = {
  /** Running as an installed app (standalone display). */
  standalone: boolean;
  ios: boolean;
  iosSafari: boolean;
  /** A native install prompt is available (Android/desktop Chromium). */
  canPromptInstall: boolean;
  /** Opens the native prompt, or the iOS guide sheet on iOS. Returns the outcome. */
  install: () => Promise<"accepted" | "dismissed" | "ios-guide" | "unavailable">;
  iosGuideOpen: boolean;
  setIosGuideOpen: (open: boolean) => void;
  /** A new service worker is waiting. */
  updateReady: boolean;
  applyUpdate: () => void;
};

const PwaContext = React.createContext<PwaContextValue | null>(null);

export function usePwa(): PwaContextValue {
  const ctx = React.useContext(PwaContext);
  if (!ctx) throw new Error("usePwa must be used inside <PwaProvider>");
  return ctx;
}

const SW_URL = "/sw.js";

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [standalone, setStandalone] = React.useState(false);
  const [platform, setPlatform] = React.useState({ ios: false, iosSafari: false });
  const [deferred, setDeferred] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [iosGuideOpen, setIosGuideOpen] = React.useState(false);
  const [waiting, setWaiting] = React.useState<ServiceWorker | null>(null);
  const reloadRequested = React.useRef(false);

  // Platform + standalone detection.
  React.useEffect(() => {
    const ua = navigator.userAgent;
    setPlatform({ ios: isIos(ua, navigator.maxTouchPoints), iosSafari: isIosSafari(ua, navigator.maxTouchPoints) });
    const update = () => {
      const s = detectStandalone(window);
      setStandalone(s);
      document.documentElement.dataset.standalone = s ? "true" : "false";
    };
    update();
    const mql = window.matchMedia("(display-mode: standalone)");
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  // Capture the install prompt (Chromium on Android/desktop).
  React.useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      toast.success("JMS is installed", { description: "Open it from your home screen or app list." });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Service worker registration + update detection.
  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // The SW is only built for production (Serwist is disabled in `next dev`).
    if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_SW_IN_DEV !== "true") return;

    // Reload only when the user accepted an update. On a first visit the new worker
    // claims the page (clientsClaim), which also fires controllerchange: no reload then.
    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing || !reloadRequested.current) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    let registration: ServiceWorkerRegistration | undefined;
    const track = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        sw?.addEventListener("statechange", () => {
          // "installed" with an existing controller = an update is waiting.
          if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
        });
      });
    };

    navigator.serviceWorker
      .register(SW_URL, { scope: "/" })
      .then((reg) => {
        registration = reg;
        track(reg);
      })
      .catch((err) => console.error("[pwa] service worker registration failed", err));

    // Check for updates when the app comes back to the foreground (common on mobile).
    const onVisible = () => {
      if (document.visibilityState === "visible") void registration?.update();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const applyUpdate = React.useCallback(() => {
    if (!waiting) return;
    reloadRequested.current = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
  }, [waiting]);

  // Update-available toast.
  React.useEffect(() => {
    if (!waiting) return;
    toast("A new version of JMS is ready", {
      id: "sw-update",
      description: "Reload to get the latest features and fixes.",
      duration: Infinity,
      action: { label: "Reload", onClick: applyUpdate },
    });
  }, [waiting, applyUpdate]);

  const install = React.useCallback(async (): Promise<"accepted" | "dismissed" | "ios-guide" | "unavailable"> => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      setDeferred(null);
      return outcome;
    }
    if (platform.ios) {
      setIosGuideOpen(true);
      return "ios-guide";
    }
    return "unavailable";
  }, [deferred, platform.ios]);

  const value = React.useMemo<PwaContextValue>(
    () => ({
      standalone,
      ios: platform.ios,
      iosSafari: platform.iosSafari,
      canPromptInstall: !!deferred,
      install,
      iosGuideOpen,
      setIosGuideOpen,
      updateReady: !!waiting,
      applyUpdate,
    }),
    [standalone, platform, deferred, install, iosGuideOpen, waiting, applyUpdate],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}
