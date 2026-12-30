import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/**
 * Phase 9 accessibility audit: axe (WCAG 2.0/2.1/2.2 A and AA rules) on every public page
 * from the sitemap, the auth pages, and every portal's main screens (in the portal
 * dev preview). Any violation fails, listed with the page, rule and first offending node.
 *
 * Runs on mobile and desktop Chrome: the navigation differs between the two.
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function sitemapPaths(baseURL: string): Promise<string[]> {
  const xml = await (await fetch(new URL("/sitemap.xml", baseURL))).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
}

const AUTH = ["/login", "/signup", "/signup/personal", "/signup/business", "/forgot-password", "/partners/apply/rider", "/partners/apply/courier"];

const PORTALS: [persona: string, paths: string[]][] = [
  ["customer", ["/app", "/app/shipments", "/app/buy-and-ship", "/app/buy-and-ship/new", "/app/claims", "/app/support", "/app/identity", "/app/account", "/app/addresses", "/app/notifications"]],
  ["merchant", ["/biz", "/biz/bulk", "/biz/wallet", "/biz/team", "/biz/developers", "/biz/claims", "/biz/support"]],
  ["rider", ["/rider"]],
  ["all", ["/partner", "/admin", "/admin/shipments", "/admin/labels", "/admin/claims", "/admin/support", "/admin/buy-and-ship", "/admin/settings", "/admin/launch", "/admin/settings/compliance"]],
];

async function audit(page: Page, paths: string[]) {
  const failures: string[] = [];
  for (const path of paths) {
    await page.goto(path, { waitUntil: "load" });
    await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, { timeout: 15_000 }).catch(() => {});
    // The marketing header is position: fixed and transparent over the hero photo; axe
    // can't see the photo and measures white-on-page-grey. Scroll so the header switches
    // to its solid state, which axe can measure; the hero text is still analysed.
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(300);
    const result = await new AxeBuilder({ page })
      .withTags(WCAG)
      // Map canvases are decorative and labelled by their container; axe can't see into WebGL.
      .exclude(".mapboxgl-canvas")
      .analyze();
    for (const v of result.violations)
      failures.push(`${path} · ${v.id} (${v.impact}) · ${v.nodes.length} node(s) · ${v.nodes[0]?.target.join(" ")}`);
  }
  return failures;
}

async function as(context: BrowserContext, persona: string, baseURL: string) {
  await context.addCookies([{ name: "jms-dev-persona", value: persona, url: baseURL }]);
}

test.describe("accessibility (axe)", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "axe runs on Chrome; layout parity is covered elsewhere");

  // In parts, so they can run in parallel and none takes many minutes.
  const PARTS = 4;
  for (let part = 0; part < PARTS; part++) {
    test(`public pages (${part + 1} of ${PARTS})`, async ({ page, baseURL }) => {
      test.setTimeout(600_000);
      const paths = (await sitemapPaths(baseURL!)).filter((_, i) => i % PARTS === part);
      expect(paths.length).toBeGreaterThan(0);
      expect(await audit(page, paths)).toEqual([]);
    });
  }

  test("auth and application pages", async ({ page }) => {
    test.setTimeout(300_000);
    expect(await audit(page, AUTH)).toEqual([]);
  });

  for (const [persona, paths] of PORTALS) {
    test(`portal screens (${persona})`, async ({ page, context, baseURL }) => {
      test.setTimeout(300_000);
      await as(context, persona, baseURL!);
      expect(await audit(page, paths)).toEqual([]);
    });
  }
});
