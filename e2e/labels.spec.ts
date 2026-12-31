import { expect, test } from "@playwright/test";

/** /admin/labels: staff type a shipment, see its ticket and print it at 4 × 6 inches. */
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "jms-dev-persona", value: "all", url: baseURL! }]);
});

test("a typed shipment becomes a printed ticket, one for each piece", async ({ page, context }) => {
  await page.goto("/admin/labels");
  await page.getByRole("button", { name: "Fill in by hand" }).click();
  await page.getByRole("button", { name: "Print ticket" }).click();
  await expect(page.getByText("Enter the sender's name")).toBeVisible();

  const sides = [
    ["From", "Ada Store", "+234 803 123 4567", "12 Allen Avenue", "Lagos"],
    ["To", "T. Bello", "0803 765 4321", "4 Aminu Kano Crescent", "Abuja"],
  ] as const;
  for (const [side, name, phone, address, city] of sides) {
    const party = page.getByRole("group", { name: side, exact: true });
    await party.getByLabel("Name").fill(name);
    await party.getByLabel("Phone").fill(phone);
    await party.getByLabel("Address").fill(address);
    await party.getByLabel("City").fill(city);
  }
  for (const [label, value] of [
    ["Pieces", "2"],
    ["Total weight", "1.2"],
    ["Length", "30"],
    ["Width", "20"],
    ["Height", "10"],
  ] as const)
    await page.getByRole("region", { name: "Ticket details" }).getByLabel(label).fill(value);
  await page.getByRole("button", { name: "Keep dry" }).click();
  await page.getByRole("switch", { name: /A ticket for each piece/ }).click();

  const ticket = page.getByRole("region", { name: "Your ticket" });
  await expect(ticket).toContainText("30 × 20 × 10 cm");
  await expect(ticket.getByRole("listitem").filter({ hasText: "Keep dry" })).toBeVisible();
  // Only a booking gives a tracking ID.
  await expect(ticket).toContainText("Write in once booked");

  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("button", { name: "Print ticket" }).click(),
  ]);
  expect(tab).toBeTruthy();
  const request = await page.locator("input[name=request]").inputValue();
  const pdf = await context.request.post("/api/admin/labels", { multipart: { request } });
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).toString("latin1").match(/\/Type \/Page\b(?!s)/g)).toHaveLength(2);
});

test("a walk-in is booked from the same page, and never without its details", async ({ page }) => {
  await page.goto("/admin/labels");
  const form = page.getByRole("region", { name: "Walk-in booking" });
  await form.getByRole("button", { name: "Bank transfer" }).click();
  await form.getByRole("button", { name: "Payment received, book it" }).click();
  for (const missing of [
    "Enter the sender's name",
    "Enter the receiver's phone number",
    "Say what is inside",
    "The customer has to accept the terms",
  ])
    await expect(form.getByText(missing)).toBeVisible();

  const sender = form.getByRole("group", { name: "Sender" });
  await sender.getByLabel("Name").fill("Ada Obi");
  await form.getByLabel("Weight (kg)").fill("1.5");
  await form.getByRole("button", { name: "Add a different parcel" }).click();
  await form.getByRole("group", { name: "Parcel 2" }).getByLabel("Weight (kg)").fill("2");
  const ticket = page.getByRole("region", { name: "Their ticket" });
  await expect(ticket).toContainText("Ada Obi");
  await expect(ticket).toContainText("3.5 kg");
  await expect(ticket).toContainText("Write in once booked");

  // Looking something else up does not lose what was typed.
  await page.getByRole("button", { name: "Use a tracking ID" }).click();
  await expect(form).toBeHidden();
  await page.getByRole("button", { name: "Book a walk-in" }).click();
  await expect(sender.getByLabel("Name")).toHaveValue("Ada Obi");
});

test("only staff who handle parcels can print", async ({ browser, baseURL }) => {
  const customer = await browser.newContext({ baseURL });
  await customer.addCookies([{ name: "jms-dev-persona", value: "customer", url: baseURL! }]);
  const answer = await customer.request.post("/api/admin/labels", { multipart: { request: "{}" } });
  expect(answer.status()).toBe(403);
  await customer.close();
});
