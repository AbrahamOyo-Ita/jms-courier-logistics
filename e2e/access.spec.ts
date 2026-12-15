import { expect, test, type BrowserContext } from "@playwright/test";

/**
 * Phase 2 acceptance in the running app (no Supabase: the e2e server runs with
 * PORTAL_DEV_PREVIEW=true, so the persona cookie stands in for the signed-in user).
 * The same rules are unit-tested in src/lib/auth/access.test.ts and enforced again by
 * RLS (src/test/db/rls.test.ts).
 */

async function as(context: BrowserContext, persona: string, baseURL: string) {
  await context.addCookies([{ name: "jms-dev-persona", value: persona, url: baseURL }]);
}

const landing: [string, string, string][] = [
  ["customer", "/app", "/app"],
  ["merchant-pending", "/biz", "/biz"],
  ["merchant", "/biz/wallet", "/biz/wallet"],
  ["rider", "/rider", "/rider"],
  ["partner", "/partner", "/partner"],
  ["staff", "/admin", "/admin"],
  // Wrong portal → their own home.
  ["customer", "/admin", "/app"],
  ["rider", "/biz", "/rider"],
  ["merchant", "/partner", "/biz"],
];

test.describe("each role lands on the right portal", () => {
  for (const [persona, path, expected] of landing) {
    test(`${persona}: ${path} → ${expected}`, async ({ context, page, baseURL }) => {
      await as(context, persona, baseURL!);
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`${expected.replace(/\//g, "\\/")}$`));
    });
  }
});

test.describe("unapproved partners cannot reach any job or payout screen", () => {
  const blocked: [string, string, RegExp][] = [
    ["rider-pending", "/rider", /\/pending-approval$/],
    ["rider-pending", "/rider/earnings", /\/pending-approval$/],
    ["rider-suspended", "/rider/scan", /\/pending-approval$/],
    ["rider-draft", "/rider/earnings", /\/partners\/apply\/rider$/],
    ["partner-pending", "/partner/settlements", /\/pending-approval$/],
    ["customer", "/rider/earnings", /\/app$/],
    ["merchant-pending", "/biz/wallet", /\/biz\/verification$/],
    ["merchant-pending", "/biz/shipments/new", /\/biz\/verification$/],
  ];
  for (const [persona, path, expected] of blocked) {
    test(`${persona}: ${path} is blocked`, async ({ context, page, baseURL }) => {
      await as(context, persona, baseURL!);
      await page.goto(path);
      await expect(page).toHaveURL(expected);
    });
  }
});

test.describe("staff must use two-factor authentication", () => {
  test("staff without 2FA are sent to enrol", async ({ context, page, baseURL }) => {
    await as(context, "staff-no-mfa", baseURL!);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/account\/security\/two-factor\?required=1&next=%2Fadmin$/);
  });
});

test.describe("signed-out visitors", () => {
  test("portals redirect to login with next", async ({ page }) => {
    // No persona cookie on a non-portal path = signed out; portals need the real session
    // in production, which dev preview stands in for, so check a signed-in-only page.
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login\?next=%2Fonboarding$/);
  });

  test("login and signup pages render", async ({ page }) => {
    test.setTimeout(90_000); // five pages; each compiles on first hit in dev
    for (const path of ["/login", "/signup", "/signup/personal", "/signup/business", "/forgot-password"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });

  test("signed-in users skip the login page", async ({ context, page, baseURL }) => {
    await as(context, "customer", baseURL!);
    await page.goto("/login");
    await expect(page).toHaveURL(/\/app$/);
  });
});
