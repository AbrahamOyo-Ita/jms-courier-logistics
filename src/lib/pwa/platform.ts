/**
 * Platform detection for install guidance. Pure functions over the user agent so they
 * can be unit-tested; browser-only wrappers live at the bottom.
 *
 * Platform limits we are honest about (A2):
 * - iOS has no `beforeinstallprompt`. Users must use Share → Add to Home Screen.
 * - iOS (16.4+) only delivers Web Push to a PWA that has been added to the Home Screen.
 * - On iOS, every browser uses WebKit, but only Safari can add to Home Screen on
 *   iOS < 16.4; newer iOS also allows it from Chrome/Edge via the Share menu.
 */

export function isIos(ua: string, maxTouchPoints = 0): boolean {
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports itself as Macintosh; touch support gives it away.
  return /Macintosh/.test(ua) && maxTouchPoints > 1;
}

export function isIosSafari(ua: string, maxTouchPoints = 0): boolean {
  return isIos(ua, maxTouchPoints) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
}

export function isAndroid(ua: string): boolean {
  return /Android/.test(ua);
}

/** Installed-app detection: `display-mode: standalone` everywhere, `navigator.standalone` on iOS. */
export function detectStandalone(win: Pick<Window, "matchMedia"> & { navigator: Navigator }): boolean {
  const iosStandalone = (win.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return (
    iosStandalone ||
    win.matchMedia("(display-mode: standalone)").matches ||
    win.matchMedia("(display-mode: fullscreen)").matches ||
    win.matchMedia("(display-mode: minimal-ui)").matches
  );
}

/* ----------------------------- Install prompt dismissal ---------------------------- */

export const INSTALL_DISMISS_KEY = "jms.install.dismissedAt";
export const INSTALL_DISMISS_DAYS = 14;

export function isDismissalActive(dismissedAt: number | null, now: number, days = INSTALL_DISMISS_DAYS): boolean {
  if (dismissedAt === null || Number.isNaN(dismissedAt)) return false;
  return now - dismissedAt < days * 24 * 60 * 60 * 1000;
}

export function readDismissedAt(storage: Pick<Storage, "getItem">): number | null {
  const raw = storage.getItem(INSTALL_DISMISS_KEY);
  return raw ? Number(raw) : null;
}

export function rememberDismissal(storage: Pick<Storage, "setItem">, now = Date.now()) {
  storage.setItem(INSTALL_DISMISS_KEY, String(now));
}

/* ------------------------------------- Badging ------------------------------------- */

/** Sets the app icon badge where the Badging API exists (installed PWAs on desktop, Android, iOS 16.4+). */
export async function setAppBadge(count: number): Promise<void> {
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0) await nav.setAppBadge?.(count);
    else await nav.clearAppBadge?.();
  } catch {
    // Badging can throw when not installed or permission is missing; it is cosmetic.
  }
}
