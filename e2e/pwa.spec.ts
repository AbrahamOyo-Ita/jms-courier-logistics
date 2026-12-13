import { expect, test } from "@playwright/test";

test.describe("PWA installability", () => {
  test("manifest has everything browsers need to install", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m).toMatchObject({
      name: "JMS Courier & Logistics",
      short_name: "JMS",
      start_url: "/app?source=pwa",
      display: "standalone",
      theme_color: "#1B3FA0",
      background_color: "#FFFFFF",
    });
    const sizes = m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}:${i.purpose}`);
    expect(sizes).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
    expect(m.shortcuts.map((s: { name: string }) => s.name)).toEqual(["Track parcel", "Send a package", "Rider jobs"]);
    expect(m.share_target).toMatchObject({ action: "/app/share", method: "POST" });
    for (const icon of m.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  });

  // Lighthouse 12 removed its PWA category; this asks Chrome itself whether the app is
  // installable (the same check that decides whether the install prompt can appear).
  test("Chrome reports no installability errors", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "CDP installability check is Chromium-only");
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const cdp = await page.context().newCDPSession(page);
    await expect
      .poll(
        async () =>
          (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors
            .map((e) => e.errorId)
            // Playwright contexts are incognito-like profiles, where Chrome never installs apps.
            .filter((id) => id !== "in-incognito"),
        { timeout: 15_000 },
      )
      .toEqual([]);
  });

  test("service worker is served without caching", async ({ request }) => {
    const res = await request.get("/sw.js");
    expect(res.ok()).toBe(true);
    expect(res.headers()["cache-control"]).toContain("no-cache");
  });

  test("iOS meta tags, touch icon and splash screens are present", async ({ page, request }) => {
    await page.goto("/");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "JMS");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    const touch = await page.locator('link[rel="apple-touch-icon"]').first().getAttribute("href");
    expect(touch).toBeTruthy();
    expect((await request.get(touch!)).ok()).toBe(true);
    const splashes = page.locator('link[rel="apple-touch-startup-image"]');
    expect(await splashes.count()).toBeGreaterThanOrEqual(10);
    expect((await request.get((await splashes.first().getAttribute("href"))!)).ok()).toBe(true);
  });
});

test.describe("offline", () => {
  // Playwright's WebKit does not run service workers reliably; Chromium covers the SW path.
  test.skip(({ browserName }) => browserName !== "chromium", "Service worker offline test runs on Chromium");

  test("unvisited pages fall back to the branded offline page", async ({ page, context }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // clientsClaim: the active worker takes control of this page without a reload.
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15_000 }).toBe(true);
    const url = page.url();

    await context.setOffline(true);
    await page.goto("/not-visited-before-" + Date.now());
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await context.setOffline(false);
    // First visit did not trigger an unprompted reload.
    expect(url).toMatch(/\/$/);
  });

  test("offline page renders directly", async ({ page }) => {
    await page.goto("/~offline");
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  });
});

test.describe("reduced motion", () => {
  test("prefers-reduced-motion disables non-essential animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/dev/ui");
    const duration = await page
      .getByRole("button", { name: "Primary", exact: true })
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration.split(",").every((d) => parseFloat(d) <= 0.001)).toBe(true);
  });

  test("animations run normally without the preference", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/dev/ui");
    const duration = await page
      .getByRole("button", { name: "Primary", exact: true })
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(duration)).toBeGreaterThan(0.1);
  });
});
