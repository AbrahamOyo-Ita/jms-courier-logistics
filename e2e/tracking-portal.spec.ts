import { expect, test } from "@playwright/test";

test("customer tracking screens have clear empty states", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "jms-dev-persona", value: "customer", url: baseURL! }]);
  await page.goto("/app/shipments");
  await expect(page.getByRole("heading", { name: "My shipments" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No shipments yet" })).toBeVisible();
  await page.goto("/app/notifications");
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No notifications yet" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Updates on this device" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
