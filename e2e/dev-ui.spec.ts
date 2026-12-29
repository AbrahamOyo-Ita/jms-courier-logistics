import { expect, test } from "@playwright/test";

const SECTIONS = [
  "Brand & tokens",
  "Buttons",
  "Headings & eyebrows",
  "Cards & stats",
  "Status & badges",
  "Form controls",
  "Stepper, tabs, accordion",
  "Dialog, sheet, toast",
  "Data table",
  "Empty, error, loading",
  "Tracking timeline",
  "Map",
  "Files, camera, scanner",
  "PWA",
];

test("component library shows every section without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/dev/ui");
  for (const name of SECTIONS) await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  expect(errors).toEqual([]);
});

test("data table sorts, filters, paginates and switches states", async ({ page }) => {
  await page.goto("/dev/ui#table");
  const table = page.getByRole("table", { name: "Sample shipments" });
  await expect(table).toBeVisible();
  await expect(page.getByText("1–10 of 23")).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("11–20 of 23")).toBeVisible();
  await page.getByLabel("Search Sample shipments").fill("Accra");
  // 5 of the 23 sample rows are Lagos → Accra.
  await expect(page.getByText("1–5 of 5")).toBeVisible();
  await page.getByRole("button", { name: /Amount/ }).click();
  await expect(page.getByRole("columnheader", { name: /Amount/ })).toHaveAttribute("aria-sort", "ascending");
  await page.getByRole("button", { name: "empty", exact: true }).click();
  await expect(page.getByText("No shipments yet").first()).toBeVisible();
  await page.getByRole("button", { name: "error", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "We couldn't load this list" })).toBeVisible();
});

test("phone input validates Nigerian numbers to E.164", async ({ page }) => {
  await page.goto("/dev/ui#forms");
  // Typing before the page is interactive is lost, so try again until it registers.
  await expect(async () => {
    await page.getByLabel("Phone (Nigeria default +234)").fill("");
    await page.getByLabel("Phone (Nigeria default +234)").fill("08031234567");
    await expect(page.getByText("Will submit +2348031234567")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
});

test("dark portal theme toggles", async ({ page }) => {
  await page.goto("/dev/ui");
  await page.getByRole("button", { name: /Dark \(portal theme\)/ }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
