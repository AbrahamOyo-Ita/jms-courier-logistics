import { expect, test } from "@playwright/test";

test.setTimeout(90_000);

test("login methods remain clear and usable", async ({ page }) => {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Sign in to JMS" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Sign in with email" })).toBeVisible();
  await page.getByRole("tab", { name: "Phone code" }).click();
  await expect(page.getByRole("form", { name: "Sign in with your phone" })).toBeVisible();
  await page.getByRole("tab", { name: "Email" }).click();
  await expect(page.getByRole("form", { name: "Sign in with email" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test("onboarding can move through all three steps and back", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "jms-dev-persona", value: "customer", url: baseURL! }]);
  await page.goto("/onboarding", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Let's get you set up" })).toBeVisible();
  await expect(page.getByText("01 · Contact details")).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { name: "Step 2 of 3: Updates" })).toHaveText("Step 2 of 3: Updates");
  await expect(page.getByRole("group", { name: "Shipment updates" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByText("01 · Contact details")).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { name: "Step 3 of 3: Install" })).toHaveText("Step 3 of 3: Install");
  await expect(page.getByText("First address")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});
