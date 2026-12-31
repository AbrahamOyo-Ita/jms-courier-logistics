import { expect, test } from "@playwright/test";

import { tooWide } from "./fits";

test("customer tracking screens have clear empty states", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "jms-dev-persona", value: "customer", url: baseURL! }]);
  await page.goto("/app/shipments");
  await expect(page.getByRole("heading", { name: "My shipments" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No shipments yet" })).toBeVisible();
  await page.goto("/app/notifications");
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No notifications yet" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Updates on this device" })).toBeVisible();
  expect(await tooWide(page)).toBeLessThanOrEqual(0);
});
