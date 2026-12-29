import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** The JMS select, date and dialog components keep the native form contract (see /dev/ui). */
test.beforeEach(async ({ page }) => {
  await page.goto("/dev/ui#forms");
});

test("required fields block submit, then every value is posted and reset", async ({ page }) => {
  const form = page.getByRole("form", { name: "Form fields demo" });
  const sent = page.getByTestId("demo-sent");
  await form.getByRole("button", { name: "Send demo form" }).click();
  await expect(sent).toHaveText("");
  // The browser moves focus to the first missing field: ours must be the visible control.
  await expect(form.getByRole("combobox", { name: /Vehicle type/ })).toBeFocused();

  await form.getByRole("combobox", { name: /Vehicle type/ }).click();
  await expect(page.getByRole("option", { name: "Truck" })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("option", { name: "Choose a vehicle" })).toHaveCount(0);
  await page.getByRole("option", { name: "Van" }).click();

  // Keyboard only.
  await form.getByRole("combobox", { name: "Status filter" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "All statuses" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Open" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(form.getByRole("combobox", { name: "Status filter" })).toHaveText("Open");

  await form.getByRole("button", { name: /Collection date/ }).click();
  await page.getByRole("gridcell").getByRole("button", { disabled: false }).filter({ hasText: /^15$/ }).first().click();
  await form.getByRole("button", { name: "Send demo form" }).click();
  await expect(sent).toHaveText(/^vehicle=van&status=open&date=\d{4}-\d{2}-15&at=2026-12-29T09:30$/);

  await form.getByRole("button", { name: "Reset demo form" }).click();
  await expect(form.getByRole("combobox", { name: /Vehicle type/ })).toHaveText("Choose a vehicle");
});

test("a long list rendered on the server keeps every option", async ({ page }) => {
  await page.getByRole("combobox", { name: "Long server list" }).click();
  await expect(page.getByRole("option")).toHaveCount(300);
  await page.getByRole("option", { name: "Sample city 300 · demo option" }).click();
  await expect(page.getByRole("combobox", { name: "Long server list" })).toHaveText("Sample city 300 · demo option");
});

test("confirm and reason dialogs return the person's answer", async ({ page }) => {
  const answer = page.getByTestId("demo-answer");
  await page.getByRole("button", { name: "Ask to confirm" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this address?" });
  await expect(confirm).toBeVisible();
  // Half-faded text fails the contrast rule: wait for the opening animation.
  await confirm.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  const result = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(answer).toHaveText("false");
  await page.getByRole("button", { name: "Ask to confirm" }).click();
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(answer).toHaveText("true");

  await page.getByRole("button", { name: "Ask for a reason" }).click();
  const reason = page.getByRole("dialog", { name: "Cancel this job?" });
  await expect(reason.getByRole("button", { name: "Cancel job" })).toBeDisabled();
  await reason.getByRole("textbox", { name: "Reason" }).fill("Customer asked");
  await reason.getByRole("button", { name: "Cancel job" }).click();
  await expect(answer).toHaveText("Customer asked");
});
