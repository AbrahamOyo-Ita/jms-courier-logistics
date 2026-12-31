"use client";

import * as React from "react";
import { toast } from "sonner";

import { detectStandalone, isIos, isIosSafari } from "@/lib/pwa/platform";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaState = {
  /** Running as an installed app (standalone display). */
  standalone: boolean;
  ios: boolean;
  iosSafari: boolean;
  /** The native install prompt, once the browser offers it (Android/desktop Chromium). */
  deferred: BeforeInstallPromptEvent | null;
  iosGuideOpen: boolean;
  /** A new service worker that is ready to take over. */
  waiting: ServiceWorker | null;
};

/*
 * Kept outside React on purpose. As a context around every page, one change (Chrome offering to
 * install the app, a few seconds after the page opens) made React rebuild every section that was
 * not interactive yet in one go: several seconds of a frozen page on a slow phone. From a store,
 * only the few components that call `usePwa` update.
 */
const INITIAL: PwaState = {
  standalone: false,
  ios: false,
  iosSafari: false,
  deferred: null,
  iosGuideOpen: false,
  waiting: null,
};
let state = INITIAL;
const listeners = new Set<() => void>();

function setState(patch: Partial<PwaState>) {
  if ((Object.keys(patch) as (keyof PwaState)[]).every((key) => state[key] === patch[key])) return;
  state = { ...state, ...patch };
  listeners.forEach((notify) => notify());
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}

/** Opens the native prompt, or the iOS guide sheet on iOS. Returns the outcome. */
async function install(): Promise<"accepted" | "dismissed" | "ios-guide" | "unavailable"> {
  const { deferred, ios } = state;
  if (deferred) {
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setState({ deferred: null });
    return outcome;
  }
  if (ios) {
    setState({ iosGuideOpen: true });
    return "ios-guide";
  }
  return "unavailable";
}

const setIosGuideOpen = (iosGuideOpen: boolean) => setState({ iosGuideOpen });

let reloadRequested = false;
function applyUpdate() {
  if (!state.waiting) return;
  reloadRequested = true;
  state.waiting.postMessage({ type: "SKIP_WAITING" });
}

function announceUpdate(waiting: ServiceWorker) {
  setState({ waiting });
  toast("A new version of JMS is ready", {
    id: "sw-update",
    description: "Reload to get the latest features and fixes.",
    duration: Infinity,
    action: { label: "Reload", onClick: applyUpdate },
  });
}

export function usePwa() {
  const { deferred, waiting, ...rest } = React.useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  );
  return {
    ...rest,
    /** A native install prompt is available (Android/desktop Chromium). */
    canPromptInstall: deferred !== null,
    install,
    setIosGuideOpen,
    updateReady: waiting !== null,
    applyUpdate,
  };
}

const SW_URL = "/sw.js";

/**
 * A finished build once opened on the dev server's address leaves its worker behind in the
 * browser. It then sits between the browser and the dev server, and asks for pages nobody
 * opened, each of which the dev server has to build (/~offline took 48 s).
 */
async function removeLeftoverWorker() {
  try {
    const old = await navigator.serviceWorker.getRegistrations();
    if (!old.length) return;
    await Promise.all(old.map((reg) => reg.unregister()));
    await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
  } catch {
    /* Private windows may refuse; the site works either way. */
  }
}

/** Watches the browser on behalf of `usePwa`. Render it once, near the root. */
export function PwaProvider({ children }: { children: React.ReactNode }) {
  // Platform + standalone detection.
  React.useEffect(() => {
    const ua = navigator.userAgent;
    setState({ ios: isIos(ua, navigator.maxTouchPoints), iosSafari: isIosSafari(ua, navigator.maxTouchPoints) });
    const update = () => {
      const standalone = detectStandalone(window);
      setState({ standalone });
      document.documentElement.dataset.standalone = standalone ? "true" : "false";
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
      setState({ deferred: e as BeforeInstallPromptEvent });
    };
    const onInstalled = () => {
      setState({ deferred: null });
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
    if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_SW_IN_DEV !== "true") {
      void removeLeftoverWorker();
      return;
    }

    // Reload only when the user accepted an update. On a first visit the new worker
    // claims the page (clientsClaim), which also fires controllerchange: no reload then.
    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing || !reloadRequested) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    let registration: ServiceWorkerRegistration | undefined;
    const track = (reg: ServiceWorkerRegistration) => {
      if (reg.waiting && navigator.serviceWorker.controller) announceUpdate(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        sw?.addEventListener("statechange", () => {
          // "installed" with an existing controller = an update is waiting.
          if (sw.state === "installed" && navigator.serviceWorker.controller) announceUpdate(sw);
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

  return children;
}
