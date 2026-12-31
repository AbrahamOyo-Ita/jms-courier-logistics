import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Website content, prices and jobs in the dashboard. Preview has no database, so nothing can be published here. */
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "jms-dev-persona", value: "super-admin", url: baseURL! }]);
});

test("staff find a sentence, change it, see what it was and put it back", async ({ page }) => {
  await page.goto("/admin/cms");
  await page.getByRole("searchbox", { name: "Find wording anywhere on the site" }).fill("worked out the same way");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByRole("link", { name: /^Pricing, Top of the page/ }).click();

  const heading = page.getByRole("textbox", { name: "Heading" });
  await expect(heading).toHaveValue("Clear prices, worked out the same way for everyone.");
  await heading.fill("Fair prices, worked out the same way for everyone.");
  await expect(page.getByText("Was: Clear prices, worked out the same way for everyone.")).toBeVisible();
  await expect(page.getByText("1 change not on the site yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in to publish" })).toBeDisabled();

  await heading.fill(" ");
  await expect(page.getByRole("alert").filter({ hasText: "can't be empty" })).toBeVisible();
  await page.getByRole("button", { name: "Put back" }).click();
  await expect(heading).toHaveValue("Clear prices, worked out the same way for everyone.");
  await expect(page.getByText("not on the site yet")).toBeHidden();
});

test("the price list shows new prices while the sample box changes", async ({ page }) => {
  await page.goto("/admin/pricing");
  const board = page.getByRole("table", { name: "Prices as visitors see them" });
  const row = board.getByRole("row", { name: /Within Calabar/ });
  const before = await row.innerText();
  await page.getByLabel("Weight (kg)").fill("20");
  await expect(row).not.toHaveText(before);
  await page.getByRole("button", { name: "Remove Within Calabar" }).click();
  await expect(row).toBeHidden();
  await expect(page.getByText("Not on the site yet.")).toBeVisible();
});

for (const path of [
  "/admin/cms",
  "/admin/cms/pages/pricing",
  "/admin/cms/lists",
  "/admin/cms/faqs",
  "/admin/cms/contact",
  "/admin/cms/search",
  "/admin/pricing",
  "/admin/careers",
])
  test(`${path} is accessible and fits the screen`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    if (path === "/admin/careers") await page.getByRole("button", { name: "Add a job" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
