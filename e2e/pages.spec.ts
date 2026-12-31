import { expect, test } from "@playwright/test";

/**
 * Phase 1B acceptance, driven by the live sitemap: every public page renders with one
 * h1, its own metadata, OG image and JSON-LD, no console errors, no horizontal
 * overflow, and (except long-form legal and article pages) at least 8 sections.
 */
const LONG_FORM = [/^\/legal\//, /^\/blog\/.+/, /^\/support\/[^/]+\/.+/];

const CANCELLED =
  /^Failed to fetch RSC payload|^ChunkLoadError|service worker registration failed|TypeError: Load failed$/;

/** Linked routes that Phase 2 (auth and partner applications) builds. Remove in Phase 2. */
async function sitemapPaths(baseURL: string): Promise<string[]> {
  const xml = await (await fetch(new URL("/sitemap.xml", baseURL))).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
}

test.describe("marketing pages", () => {
  test.describe.configure({ mode: "parallel" });

  test("every sitemap page meets the Phase 1B bar", async ({ page, baseURL, browserName }, info) => {
    test.setTimeout(600_000);
    const paths = await sitemapPaths(baseURL!);
    expect(paths.length).toBeGreaterThan(50);
    const failures: string[] = [];
    for (const path of paths) {
      const errors: string[] = [];
      const onConsole = (m: { type(): string; text(): string }) => {
        // Failed requests are checked by URL below; the console line doesn't carry it.
        if (m.type() !== "error" || m.text().startsWith("Failed to load resource")) return;
        // Safari logs downloads that are cancelled when this loop moves to the next page: link
        // prefetches, scripts loaded on demand and the service worker. Chrome still checks these.
        if (browserName === "webkit" && CANCELLED.test(m.text())) return;
        errors.push(m.text());
      };
      const onResponse = (r: { status(): number; url(): string }) => {
        const u = new URL(r.url());
        if (r.status() >= 400) errors.push(`${r.status()} ${u.pathname}`);
      };
      page.on("console", onConsole);
      page.on("response", onResponse);
      const res = await page.goto(path, { waitUntil: "load" });
      // React reveals streamed Suspense content in batches after load; wait for it.
      await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, { timeout: 15_000 });
      const status = res?.status() ?? 0;
      const data = await page.evaluate(() => ({
        h1: document.querySelectorAll("h1").length,
        sections: document.querySelectorAll("main section:not(section section)").length,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? "",
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
        jsonLd: document.querySelectorAll('script[type="application/ld+json"]').length,
        lorem: /lorem ipsum/i.test(document.body.innerText),
      }));
      page.off("console", onConsole);
      page.off("response", onResponse);
      const longForm = LONG_FORM.some((re) => re.test(path));
      const problems = [
        status !== 200 && `status ${status}`,
        data.h1 !== 1 && `${data.h1} h1`,
        !longForm && data.sections < 8 && `${data.sections} sections`,
        data.overflow > 1 && `overflows by ${data.overflow}px`,
        !data.description && "no description",
        !data.ogImage && "no og:image",
        !data.canonical && "no canonical",
        data.jsonLd === 0 && "no JSON-LD",
        data.lorem && "lorem ipsum",
        errors.length > 0 && `console: ${errors[0]!.slice(0, 120)}`,
      ].filter(Boolean);
      if (problems.length) failures.push(`${path}: ${problems.join(", ")}`);
    }
    await info.attach("checked", { body: paths.join("\n") });
    expect(failures, failures.join("\n")).toEqual([]);
  });

  test("unknown slugs are 404s", async ({ page }) => {
    for (const path of [
      "/services/teleport",
      "/blog/nope",
      "/support/nope/nope",
      "/careers/nope",
      "/legal/nope",
      "/network/offices/nope",
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
    }
  });

  test("an unknown tracking ID shows the honest not-found state", async ({ page }) => {
    await page.goto("/track/JMS-NG-GH-000125");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/couldn.t find|not found|no shipment/i).first()).toBeVisible();
  });

  test("OG image route renders a PNG", async ({ request }) => {
    const res = await request.get("/og?title=Pricing&eyebrow=Pricing");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
  });
});
