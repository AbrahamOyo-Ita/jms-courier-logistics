import { expect, test } from "@playwright/test";

test.describe("portal app shell", () => {
  test("mobile: bottom tab bar with at most 5 tabs", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/app");
    const tabs = page.getByRole("navigation", { name: "Primary" }).getByRole("link");
    await expect(tabs.first()).toBeVisible();
    expect(await tabs.count()).toBeLessThanOrEqual(5);
    await expect(page.getByRole("link", { name: "Home" }).last()).toHaveAttribute("aria-current", "page");
  });

  test("desktop: collapsible sidebar", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop only");
    await page.goto("/admin");
    const sidebar = page.getByRole("complementary", { name: "JMS Admin navigation" });
    await expect(sidebar).toBeVisible();
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  });

  test("every portal renders its shell with notifications bell", async ({ page }) => {
    for (const path of ["/app", "/biz", "/rider", "/partner", "/admin"]) {
      await page.goto(path);
      await expect(page.locator('a[data-slot="icon-button"][aria-label="Notifications"]')).toBeVisible();
      await expect(page.locator("main#main")).toBeVisible();
    }
  });
});
