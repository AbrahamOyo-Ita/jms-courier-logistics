/**
 * Turns a raw user agent into a short, friendly device label for the sessions list
 * ("Chrome on Android", "Safari on iPhone"). Deliberately small: it names the common
 * browsers and platforms and falls back to "Unknown device" rather than guessing.
 */
export type DeviceInfo = {
  browser: string | null;
  os: string | null;
  kind: "mobile" | "tablet" | "desktop" | "unknown";
  label: string;
};

function detectBrowser(ua: string): string | null {
  // Order matters: Edge, Opera and Samsung Internet all contain "Chrome"; Chrome on iOS contains "Safari".
  if (/EdgA?\/|EdgiOS\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/FxiOS\/|Firefox\//.test(ua)) return "Firefox";
  if (/CriOS\/|Chrome\/|Chromium\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return "Safari";
  if (/iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua)) return "Safari";
  if (/^node|undici|curl\//i.test(ua)) return "Script";
  return null;
}

function detectOs(ua: string): { os: string | null; kind: DeviceInfo["kind"] } {
  if (/iPad/.test(ua)) return { os: "iPad", kind: "tablet" };
  if (/iPhone|iPod/.test(ua)) return { os: "iPhone", kind: "mobile" };
  if (/Android/.test(ua)) return { os: "Android", kind: /Mobile/.test(ua) ? "mobile" : "tablet" };
  if (/CrOS/.test(ua)) return { os: "ChromeOS", kind: "desktop" };
  if (/Windows/.test(ua)) return { os: "Windows", kind: "desktop" };
  // iPadOS 13+ reports itself as a Mac; it can't be told apart from the UA alone.
  if (/Macintosh|Mac OS X/.test(ua)) return { os: "Mac", kind: "desktop" };
  if (/Linux/.test(ua)) return { os: "Linux", kind: "desktop" };
  return { os: null, kind: "unknown" };
}

export function describeUserAgent(ua: string | null | undefined): DeviceInfo {
  const s = (ua ?? "").trim();
  if (!s) return { browser: null, os: null, kind: "unknown", label: "Unknown device" };
  const browser = detectBrowser(s);
  const { os, kind } = detectOs(s);
  const label = browser && os ? `${browser} on ${os}` : browser ? browser : os ? `Browser on ${os}` : "Unknown device";
  return { browser, os, kind, label };
}
