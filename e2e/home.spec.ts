import { expect, test, type Locator, type Page } from "@playwright/test";

test.describe("home page", () => {
  test("has 20 sections and no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main#main > section")).toHaveCount(20);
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

  test("quick quote: only serviceable destinations, priced through the engine", async ({ page }) => {
    await page.goto("/#quote");
    const form = page.getByRole("form", { name: "Get a quote" });
    await choose(page, form, "Pickup country", "Nigeria");
    await choose(page, form, "Pickup city", "Calabar");
    await choose(page, form, "Destination country", "Nigeria");
    await form.getByRole("combobox", { name: "Destination city" }).click();
    const options = (await page.getByRole("option").allTextContents()).join(" ");
    expect(options).toContain("Lagos");
    expect(options).not.toContain("Accra");
    await page.getByRole("option", { name: /^Lagos/ }).click();
    await form.getByLabel("Weight (kg)").fill("2");
    await form.getByLabel("Length (cm)").fill("30");
    await form.getByLabel("Width (cm)").fill("20");
    await form.getByLabel("Height (cm)").fill("15");
    await form.getByRole("button", { name: "See prices" }).click();
    await expect(page.getByRole("heading", { name: /Calabar → Lagos/ })).toBeVisible();
    await expect(page.getByText("₦").first()).toBeVisible();
    const book = page.getByRole("link", { name: "Book this" }).first();
    await expect(book).toHaveAttribute("href", /\/ship\?from=calabar&to=lagos&tier=express/);
    await expect(page.getByText(/PLACEHOLDER rates/)).toBeVisible();
  });

  test("quick quote: Lagos reaches Accra with customs-inclusive international tiers", async ({ page }) => {
    await page.goto("/#quote");
    const form = page.getByRole("form", { name: "Get a quote" });
    await choose(page, form, "Pickup country", "Nigeria");
    await choose(page, form, "Pickup city", "Lagos");
    await choose(page, form, "Destination country", "Ghana");
    await choose(page, form, "Destination city", "Accra");
    for (const [label, v] of [
      ["Weight (kg)", "5"],
      ["Length (cm)", "40"],
      ["Width (cm)", "30"],
      ["Height (cm)", "20"],
    ] as const)
      await form.getByLabel(label).fill(v);
    await form.getByRole("button", { name: "See prices" }).click();
    await expect(page.getByText("Air Express", { exact: true }).last()).toBeVisible();
    await expect(page.getByText("plus customs clearance").first()).toBeVisible();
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
    await expect(page).toHaveURL(/\/track\/JMS-NG-NG-000431$/);
  });

  test("structured data and SEO routes", async ({ page, request }) => {
    await page.goto("/");
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    const data = JSON.parse(ld ?? "[]") as { "@type": string }[];
    expect(data.map((d) => d["@type"])).toEqual(["Organization", "LocalBusiness"]);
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

  test("desktop: header turns solid after scrolling", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop only");
    await page.goto("/");
    await expect(page.locator("header[data-tone]")).toHaveAttribute("data-tone", "dark");
    await page.mouse.wheel(0, 600);
    await expect(page.locator("header[data-tone]")).toHaveAttribute("data-tone", "light");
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
