import { describe, expect, it } from "vitest";

import {
  INSTALL_DISMISS_KEY,
  detectStandalone,
  isAndroid,
  isDismissalActive,
  isIos,
  isIosSafari,
  readDismissedAt,
  rememberDismissal,
} from "./platform";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  ipadOs:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

describe("platform detection", () => {
  it("detects iOS Safari vs other iOS browsers", () => {
    expect(isIos(UA.iphoneSafari)).toBe(true);
    expect(isIosSafari(UA.iphoneSafari)).toBe(true);
    expect(isIos(UA.iphoneChrome)).toBe(true);
    expect(isIosSafari(UA.iphoneChrome)).toBe(false);
  });
  it("treats a touch 'Macintosh' as iPadOS, a desktop Mac as not iOS", () => {
    expect(isIos(UA.ipadOs, 5)).toBe(true);
    expect(isIos(UA.ipadOs, 0)).toBe(false);
  });
  it("detects Android", () => {
    expect(isAndroid(UA.android)).toBe(true);
    expect(isIos(UA.android)).toBe(false);
  });
  it("detects standalone via display-mode or navigator.standalone", () => {
    const mm = (matches: boolean) => () => ({ matches }) as MediaQueryList;
    expect(detectStandalone({ matchMedia: mm(true), navigator: {} as Navigator })).toBe(true);
    expect(detectStandalone({ matchMedia: mm(false), navigator: { standalone: true } as unknown as Navigator })).toBe(
      true,
    );
    expect(detectStandalone({ matchMedia: mm(false), navigator: {} as Navigator })).toBe(false);
  });
});

describe("install prompt dismissal (14 days)", () => {
  const day = 24 * 60 * 60 * 1000;
  it("is active within 14 days and expires after", () => {
    const now = Date.UTC(2026, 11, 13);
    expect(isDismissalActive(null, now)).toBe(false);
    expect(isDismissalActive(now - 13 * day, now)).toBe(true);
    expect(isDismissalActive(now - 14 * day, now)).toBe(false);
    expect(isDismissalActive(Number.NaN, now)).toBe(false);
  });
  it("round-trips through storage", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    expect(readDismissedAt(storage)).toBeNull();
    rememberDismissal(storage, 1234);
    expect(store.get(INSTALL_DISMISS_KEY)).toBe("1234");
    expect(readDismissedAt(storage)).toBe(1234);
  });
});
