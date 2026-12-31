import { expect, test, type Page } from "@playwright/test";

/**
 * Moving between public pages. The hero shows at once and the sections below it follow
 * (components/marketing/page/part.tsx), so these check that nothing is lost on the way.
 */
const SECTIONS = [
  "overview",
  "who-for",
  "features",
  "how-it-works",
  "transit",
  "pricing",
  "your-price",
  "packaging",
  "restrictions",
  "related",
  "faq",
];

/** Waits until React answers clicks on this link, so the page changes inside the site. */
async function ready(page: Page, link: string) {
  await page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  }, link);
}

async function openAirExpress(page: Page) {
  await page.goto("/services");
  await ready(page, 'main a[href="/services/air-express"]');
  await page.locator('main a[href="/services/air-express"]').first().click();
  await expect(page.getByRole("heading", { level: 1, name: "When it can't wait, send it by air." })).toBeVisible();
}

test.describe("moving between public pages", () => {
  test("every section arrives after a click, in page order", async ({ page }) => {
    await openAirExpress(page);
    await expect(page.locator("#faq")).toBeAttached();
    const ids = await page.locator("main > section[id]").evaluateAll((all) => all.map((s) => s.id));
    expect(ids).toEqual([...SECTIONS, "service-cta"]);
  });

  test("going back returns to the same place on the page", async ({ page }) => {
    await page.goto("/services/road-freight");
    await ready(page, '#related a[href="/services/air-express"]');
    const link = page.locator('#related a[href="/services/air-express"]');
    await link.scrollIntoViewIfNeeded();
    // Photos and sections above settle first.
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(2000);
    await link.click();
    await expect(page).toHaveURL(/air-express$/);
    await expect(page.locator("#faq")).toBeAttached();
    await page.goBack();
    await expect(page).toHaveURL(/road-freight$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 200);
    await expect(link).toBeInViewport();
  });

  test("a link to a place on another page lands on it", async ({ page }) => {
    await page.goto("/services");
    await ready(page, 'footer a[href="/contact#contact-form"]');
    await page.locator('footer a[href="/contact#contact-form"]').first().click();
    await expect(page).toHaveURL(/contact#contact-form$/);
    await expect(page.locator("#contact-form")).toBeInViewport();
  });

  test("a link to a place further down lands on it", async ({ page }) => {
    await openAirExpress(page);
    await page.getByRole("link", { name: "Get a price" }).click();
    await expect(page.locator("#your-price-heading")).toBeInViewport();
  });
});

test.describe("on a slow network", () => {
  // Its requests would go round the delay below.
  test.use({ serviceWorkers: "block" });

  test("a press shows at once that it was received", async ({ page }) => {
    await page.route(/[?&]_rsc=/, async (route) => {
      await new Promise((done) => setTimeout(done, 2000));
      await route.continue().catch(() => undefined);
    });
    await page.goto("/services");
    const link = 'main a[href="/services/air-express"]';
    await ready(page, link);
    const line = page.locator("#nav-progress");
    await expect(line).not.toHaveAttribute("data-busy");
    // In the page itself, in the same moment as the press: no waiting for the network.
    const marked = await page.locator(link).first().evaluate((a: HTMLAnchorElement) => {
      a.click();
      return document.getElementById("nav-progress")?.hasAttribute("data-busy");
    });
    expect(marked).toBe(true);
    await expect(page).toHaveURL(/air-express$/);
    await expect(line).not.toHaveAttribute("data-busy");
  });
});
