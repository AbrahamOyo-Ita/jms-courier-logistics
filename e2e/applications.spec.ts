import { expect, test } from "@playwright/test";

test.setTimeout(120_000);

const persona = (value: string, url: string) => [{ name: "jms-dev-persona", value, url }];

test("signed-out visitors see what to prepare before applying", async ({ page }) => {
  await page.goto("/partners/apply/courier", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1, name: "Partner with JMS" })).toBeVisible();
  await expect(page.getByText("Operating licence").first()).toBeVisible();
});

test("courier wizard walks the first steps in preview mode", async ({ page, context, baseURL }) => {
  await context.addCookies(persona("customer", baseURL!));
  await page.goto("/partners/apply/courier", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Preview mode.")).toBeVisible();

  // Empty company step: validation errors, no navigation.
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page.getByText("Enter the company name")).toBeVisible();

  await page.getByLabel("Registered company name").fill("Preview Freight Ltd");
  await page.getByRole("combobox", { name: /business type/i }).click();
  await page.getByRole("option").first().click();
  await page.getByLabel("Registration number").fill("RC 1234567");
  await page.getByLabel("Registered address").fill("12 Example Street, Lagos");
  await page.getByRole("button", { name: /continue/i }).click();

  await expect(page.getByRole("heading", { name: "Operating licence", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test("pending applicants see their review status", async ({ page, context, baseURL }) => {
  await context.addCookies(persona("rider-pending", baseURL!));
  await page.goto("/pending-approval", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Rider application" })).toBeVisible();
  await expect(page.getByText("Under review").first()).toBeVisible();
});

test("unverified businesses are steered to verification", async ({ page, context, baseURL }) => {
  await context.addCookies(persona("merchant-pending", baseURL!));
  await page.goto("/biz/verification", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1, name: "Business verification" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
});
