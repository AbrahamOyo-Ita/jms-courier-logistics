import { expect, test, type Page } from "@playwright/test";

import { BULK_COLUMNS } from "../../src/lib/bulk/template";

/**
 * Phase 9 end-to-end flows against a STAGING deployment with real Supabase and provider
 * test keys. Skipped unless E2E_STAGING=1. Run after `pnpm demo:seed --staging`:
 *
 *   E2E_STAGING=1 PLAYWRIGHT_BASE_URL=https://staging.example DEMO_PASSWORD=… \
 *   E2E_API_KEY=jms_test_… pnpm exec playwright test e2e/staging --project=desktop-chrome
 *
 * Covered here: sign-up (personal, business), customer sign-in, bulk upload pricing,
 * public API booking with a test key, and claim submission.
 * Card payment on the provider's hosted page and the hub → rider → proof-of-delivery chain
 * need a Paystack test card and staff two-factor codes; they are scripted step by step in
 * docs/runbooks/staging-walkthrough.md, and their database rules are covered by
 * src/test/db/phase3.test.ts, phase5-finance.test.ts and phase6-dispatch.test.ts.
 */
const enabled = process.env.E2E_STAGING === "1";
const password = process.env.DEMO_PASSWORD ?? "";
const DEMO = "demo.jmslogistics.test";

test.skip(!enabled, "Staging flows run only with E2E_STAGING=1 against a seeded staging site.");
test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);

async function signIn(page: Page, who: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${who}@${DEMO}`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

test("a new personal customer can sign up and is asked to confirm their email", async ({ page }) => {
  await page.goto("/signup/personal");
  await page.getByLabel("Full name").fill("E2E Customer");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}@${DEMO}`);
  await page.getByLabel("Mobile number").fill("8000000123");
  await page.getByLabel("Password", { exact: true }).fill(`E2e-${Date.now()}-pass!`);
  await page.getByLabel("City").fill("Calabar");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/, { timeout: 30_000 });
});

test("the business, rider and courier sign-up journeys open for a new applicant", async ({ page }) => {
  await page.goto("/signup/business");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/partners/apply/rider");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/partners/apply/courier");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a seeded customer signs in and lands on their dashboard", async ({ page }) => {
  await signIn(page, "customer");
  await expect(page).toHaveURL(/\/app/);
  await page.goto("/app/shipments");
  await expect(page.getByText(/JMS-NG-NG-\d{6}/).first()).toBeVisible();
});

test("a business uploads a CSV and every row is priced against a live route", async ({ page }) => {
  await signIn(page, "merchant");
  await page.goto("/biz/bulk");
  const header = BULK_COLUMNS.map((c) => c.header).join(",");
  const row = BULK_COLUMNS.map((c) => (c.key === "reference" ? `E2E-${Date.now()}` : c.example)).join(",");
  await page.locator('input[type="file"]').setInputFiles({ name: "e2e.csv", mimeType: "text/csv", buffer: Buffer.from(`${header}\n${row}\n`) });
  await expect(page.getByText(/₦\s?[\d,]+/).first()).toBeVisible({ timeout: 30_000 });
});

test("the public API books a sandbox shipment with a test key", async ({ request }) => {
  test.skip(!process.env.E2E_API_KEY, "Set E2E_API_KEY to a test key from /biz/developers.");
  const auth = { authorization: `Bearer ${process.env.E2E_API_KEY}` };
  const quote = await request.post("/api/v1/quotes", {
    headers: auth,
    data: { originCityId: "lagos", destinationCityId: "abuja", weightKg: 1.5, lengthCm: 30, widthCm: 20, heightCm: 10, parcelType: "parcel" },
  });
  expect(quote.status(), await quote.text()).toBe(200);
  const res = await request.post("/api/v1/shipments", {
    headers: { ...auth, "idempotency-key": `e2e-${Date.now()}` },
    data: {
      originCityId: "lagos",
      destinationCityId: "abuja",
      tier: "standard",
      reference: `E2E-${Date.now()}`,
      sender: { name: "E2E Store", phone: "+2348012345678", address: { line1: "1 Sample Street", city: "Lagos", countryCode: "NG" } },
      recipient: { name: "E2E Recipient", phone: "+2348098765432", address: { line1: "2 Example Close", city: "Abuja", countryCode: "NG" } },
      parcels: [{ weightKg: 1.5, lengthCm: 30, widthCm: 20, heightCm: 10, parcelType: "parcel" }],
      items: [{ description: "Cotton dresses", quantity: 3, value: { amount: 4500000, currency: "NGN" } }],
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  const body = await res.json();
  expect(body.trackingId).toMatch(/^JMS-NG-NG-9\d{5}$/);
});

test("a customer files a claim on one of their shipments", async ({ page }) => {
  await signIn(page, "customer");
  await page.goto("/app/claims/new");
  const select = page.getByLabel("Shipment");
  const options = await select.locator("option").all();
  // The seed opens one claim; pick a shipment without one if the form offers several.
  await select.selectOption({ index: options.length > 2 ? options.length - 1 : 1 });
  await page.getByText("Damaged", { exact: false }).first().click();
  await page.getByLabel("Describe the problem").fill("E2E: the outer box arrived crushed and one item inside is broken.");
  await page.getByLabel(/Amount you/).fill("5000");
  await page.getByRole("button", { name: "File claim" }).click();
  await expect(page).toHaveURL(/\/app\/claims\/[0-9a-f-]{36}/, { timeout: 30_000 });
});
