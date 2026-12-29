import { describe, expect, it } from "vitest";

import { describeUserAgent } from "./user-agent";

const UA = {
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  chromeIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  firefoxMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:133.0) Gecko/20100101 Firefox/133.0",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  samsung:
    "Mozilla/5.0 (Linux; Android 13; SAMSUNG SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
  ipad: "Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1",
  opera:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0",
};

describe("describeUserAgent", () => {
  it.each([
    [UA.chromeAndroid, "Chrome on Android", "mobile"],
    [UA.safariIphone, "Safari on iPhone", "mobile"],
    [UA.chromeIos, "Chrome on iPhone", "mobile"],
    [UA.edgeWindows, "Edge on Windows", "desktop"],
    [UA.firefoxMac, "Firefox on Mac", "desktop"],
    [UA.safariMac, "Safari on Mac", "desktop"],
    [UA.samsung, "Samsung Internet on Android", "mobile"],
    [UA.ipad, "Safari on iPad", "tablet"],
    [UA.opera, "Opera on Windows", "desktop"],
  ])("%s → %s", (ua, label, kind) => {
    const d = describeUserAgent(ua);
    expect(d.label).toBe(label);
    expect(d.kind).toBe(kind);
  });

  it("falls back honestly", () => {
    expect(describeUserAgent(null).label).toBe("Unknown device");
    expect(describeUserAgent("").label).toBe("Unknown device");
    expect(describeUserAgent("SomethingElse/1.0").label).toBe("Unknown device");
    expect(describeUserAgent("Mozilla/5.0 (X11; Linux x86_64)").label).toBe("Browser on Linux");
  });
});
