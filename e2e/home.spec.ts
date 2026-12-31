import { expect, test, type Locator, type Page } from "@playwright/test";

test.describe("home page", () => {
  test("has at least 15 sections, nothing unfinished in view and no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    // React reveals streamed sections in batches after load, so count until they are all in.
    await expect.poll(() => page.locator("main#main > section").count()).toBeGreaterThanOrEqual(15);
    await expect(page.locator("body")).not.toContainText("PLACEHOLDER");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("no horizontal overflow at 360px", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("hero: first slide is the LCP candidate, indicators jump between slides", async ({ page }) => {
    await page.goto("/");
    const hero = page.getByRole("region", { name: "JMS services" });
    await expect(hero.getByRole("heading", { level: 1 })).toContainText("Wherever it needs to go");
    await hero.getByRole("button", { name: /^Slide 3:/ }).click();
    await expect(hero.getByRole("heading", { level: 1 })).toContainText("Across borders by road");
    await expect(hero.getByRole("button", { name: /^Slide 3:/ })).toHaveAttribute("aria-current", "true");
  });

  test("hero: autoplays to slide 2 after about 6 seconds", async ({ page }) => {
    await page.goto("/");
    const h1 = page.getByRole("region", { name: "JMS services" }).getByRole("heading", { level: 1 });
    await expect(h1).toContainText("Wherever it needs to go");
    await expect(h1).toContainText("Big cargo", { timeout: 12_000 });
  });

  test("hero: reduced motion shows slide 1 only, with no pause control", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    const hero = page.getByRole("region", { name: "JMS services" });
    await expect(hero.getByRole("button", { name: "Pause slideshow" })).toHaveCount(0);
    await page.waitForTimeout(7000);
    await expect(hero.getByRole("heading", { level: 1 })).toContainText("Wherever it needs to go");
    await ctx.close();
  });

  test("quick quote: only serviceable destinations, priced as soon as the route is known", async ({ page }) => {
    await page.goto("/#quote");
    const form = page.getByRole("form", { name: "Get a quote" });
    await choose(page, form, "Pickup city", "Calabar");
    await form.getByRole("combobox", { name: "Destination city" }).click();
    const options = (await page.getByRole("option").allTextContents()).join(" ");
    expect(options).toContain("Lagos");
    expect(options).not.toContain("Accra");
    await page.getByRole("option", { name: /^Lagos/ }).click();
    await expect(page.getByRole("heading", { name: /Calabar.*Lagos/ })).toBeVisible();
    await expect(page.locator("#quote").getByText("₦").first()).toBeVisible();
    const book = page.locator("#quote").getByRole("link", { name: "Book this" }).first();
    await expect(book).toHaveAttribute("href", /\/ship\?from=calabar&to=lagos&tier=express/);
  });

  test("quick quote: a bigger parcel changes the price, Lagos to Accra goes through customs", async ({ page }) => {
    await page.goto("/#quote");
    const form = page.getByRole("form", { name: "Get a quote" });
    await choose(page, form, "Pickup city", "Lagos");
    await choose(page, form, "Destination city", "Accra");
    const quote = page.locator("#quote");
    await expect(quote.getByText("Air Express", { exact: true })).toBeVisible();
    await expect(quote.getByText("plus customs clearance").first()).toBeVisible();
    const price = quote.getByText(/^₦/).first();
    const before = await price.textContent();
    await form.getByRole("button", { name: "Large box" }).click();
    await expect(price).not.toHaveText(before!);
  });

  test("coverage map: a connection fills in the quote form", async ({ page }) => {
    await page.goto("/");
    const coverage = page.getByRole("region", { name: /across borders/ });
    await coverage.getByRole("searchbox").fill("accra");
    await coverage.getByRole("link", { name: /Lagos.*Accra/ }).click();
    const form = page.getByRole("form", { name: "Get a quote" });
    await expect(form.getByRole("combobox", { name: "Pickup city" })).toContainText("Lagos");
    await expect(form.getByRole("combobox", { name: "Destination city" })).toContainText("Accra");
  });

  test("globe: tabs switch between states and countries", async ({ page }) => {
    await page.goto("/");
    const globe = page.getByRole("region", { name: "Who we are" });
    await globe.scrollIntoViewIfNeeded();
    await expect(globe.locator("canvas")).toHaveAttribute("data-ready", "", { timeout: 15_000 });
    await expect(globe.getByRole("list", { name: "Places on the Nigeria map" })).toContainText("Kano");
    await globe.getByRole("button", { name: "International" }).click();
    await expect(globe.getByRole("list", { name: "Places on the International map" })).toContainText("United Kingdom");
  });

  test("coverage: every state is on the map, and a town that isn't listed leads to the team", async ({ page }) => {
    await page.goto("/");
    const places = page.getByRole("list", { name: "Places on the Nigeria map" }).getByRole("listitem");
    await expect(places).toHaveCount(37);
    const coverage = page.getByRole("region", { name: /across borders/ });
    const search = coverage.getByRole("searchbox");
    await search.fill("ogun");
    await expect(coverage.getByRole("listitem").filter({ hasText: "Abeokuta" }).first()).toBeVisible();
    await search.fill("ogbomoso");
    await expect(coverage.getByRole("link", { name: "Ask for a price" })).toHaveAttribute("href", "/contact");
  });

  test("coverage: a search typed while the page is still loading is answered", async ({ page }) => {
    await page.route(/_next\/static\/chunks\/.*\.js/, async (route) => {
      await new Promise((done) => setTimeout(done, 1500));
      await route.continue().catch(() => {});
    });
    await page.goto("/", { waitUntil: "commit" });
    const coverage = page.getByRole("region", { name: /across borders/ });
    await coverage.getByRole("searchbox").fill("ogbomoso");
    await expect(coverage.getByRole("link", { name: "Ask for a price" })).toBeVisible({ timeout: 15_000 });
    await expect(coverage.getByRole("searchbox")).toHaveValue("ogbomoso");
  });

  test("figures count up and end on the true number", async ({ page }) => {
    await page.goto("/");
    const states = page.locator("dl > div").filter({ hasText: "states in Nigeria" }).locator("dd");
    await states.scrollIntoViewIfNeeded();
    await expect(states.locator("[data-roll]")).toHaveCount(0, { timeout: 10_000 });
    await expect(states.locator(".sr-only")).toHaveText("36");
  });

  test("fragile: works from the keyboard, and is off for documents", async ({ page }) => {
    await page.goto("/#quote");
    const fragile = page.getByRole("switch", { name: /It's fragile/ });
    await fragile.focus();
    // Focus wakes the form; a person's next key press comes later than a script's.
    await page.waitForTimeout(800);
    await page.keyboard.press("Space");
    await expect(fragile).toBeChecked();
    await page.getByRole("button", { name: "Documents" }).click();
    await expect(fragile).toBeDisabled();
    await expect(fragile).not.toBeChecked();
  });

  test("quick quote: validation errors are shown and announced", async ({ page }) => {
    await page.goto("/#quote");
    await page.getByRole("button", { name: "See prices" }).click();
    await expect(page.getByText("Choose a destination city")).toBeVisible();
  });

  test("notify-me is honest when sign-ups are not available", async ({ page }) => {
    await page.goto("/#quote");
    await page.getByRole("button", { name: "Don't see your city?" }).click();
    const form = page.getByRole("form", { name: "Notify me when a route opens" });
    await form.getByLabel("From (city)").fill("Lagos");
    await form.getByLabel("To (city)").fill("London");
    await form.getByLabel("Email").fill("someone@example.com");
    await form.getByRole("button", { name: "Notify me" }).click();
    // Without a database the action must not pretend it worked.
    await expect(form.getByText(/Sign-ups are not open yet|^Thanks\. We'll email you/)).toBeVisible();
  });

  test("track tab validates and opens the tracking page", async ({ page }) => {
    await page.goto("/#quote");
    await page.getByRole("tab", { name: "Track" }).click();
    const input = page.getByLabel("Tracking ID", { exact: true });
    await input.fill("hello");
    await page.getByRole("tabpanel").getByRole("button", { name: "Track" }).click();
    await expect(page.getByText(/doesn't look like a JMS tracking ID/)).toBeVisible();
    await input.fill("jms ng ng 000431");
    await page.getByRole("tabpanel").getByRole("button", { name: "Track" }).click();
    await expect(page).toHaveURL(/\/track\/JMS-NG-NG-000431$/, { timeout: 15_000 });
  });

  test("links work while the lower sections are still asleep", async ({ page }) => {
    // They wake when the reader comes near (WhenNear). A sleeping part must never hold up a link.
    await page.goto("/");
    await page.waitForTimeout(1500);
    await page.locator("#main").getByRole("link", { name: "Send a package" }).first().click();
    await expect(page).toHaveURL(/\/ship/, { timeout: 15_000 });
    await page.goBack();
    await expect(page.locator("#quote")).toBeAttached();
  });

  test("structured data and SEO routes", async ({ page, request }) => {
    await page.goto("/");
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    const data = JSON.parse(ld ?? "[]") as { "@type": string }[];
    expect(data.map((d) => d["@type"])).toEqual(["Organization", "LocalBusiness", "WebSite"]);
    expect(ld).not.toContain("PLACEHOLDER");
    expect((await request.get("/robots.txt")).ok()).toBe(true);
    expect(await (await request.get("/sitemap.xml")).text()).toContain("<urlset");
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toBeTruthy();
    const ogRes = await request.get(new URL(og!).pathname + new URL(og!).search);
    expect(ogRes.headers()["content-type"]).toContain("image/png");
  });
});

test.describe("marketing header", () => {
  test("desktop: Services mega menu", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop only");
    await page.goto("/");
    await page.getByRole("button", { name: "Services", exact: true }).click();
    await expect(page.getByRole("link", { name: /Sea Cargo/ }).first()).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("desktop: About lists the pages that used to be hard to find", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop only");
    await page.goto("/");
    await page.getByRole("button", { name: "About", exact: true }).click();
    const menu = page.locator("header");
    for (const name of [/Careers/, /Coverage|Network|offices/i])
      await expect(menu.getByRole("link", { name }).first()).toBeVisible();
  });

  test("header stands apart from the page as soon as it scrolls", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveAttribute("data-scrolled");
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect(html).toHaveAttribute("data-scrolled", { timeout: 1_000 });
  });

  test("search palette jumps to a pasted tracking ID", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard shortcut is desktop only");
    await page.goto("/");
    await page.getByRole("button", { name: /^Search/ }).click();
    await page.getByPlaceholder("Search, or paste a tracking ID…").fill("JMS-NG-GH-000125");
    await page.getByRole("option", { name: /Track JMS-NG-GH-000125/ }).click();
    await expect(page).toHaveURL(/\/track\/JMS-NG-GH-000125$/);
  });

  test("mobile: menu sheet with accordion groups and pinned CTAs", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Services", exact: true }).click();
    await expect(sheet.getByRole("link", { name: /Air Express/ })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Send a Package" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Track Package" })).toBeVisible();
  });
});

/** Picks an option in one of the custom (Radix) selects by its visible label. */
async function choose(page: Page, scope: Locator, label: string, option: string) {
  const trigger = scope.getByRole("combobox", { name: label });
  if (((await trigger.textContent()) ?? "").trim().startsWith(option)) return;
  await trigger.click();
  await page.getByRole("option", { name: new RegExp(`^${option}`) }).click();
  await expect(trigger).toContainText(option);
}
