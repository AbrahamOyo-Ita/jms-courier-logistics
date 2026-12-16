import { expect, test, type BrowserContext } from "@playwright/test";

/**
 * Passenger transport (PART D) in the running app without Supabase: portals render in
 * preview, approval gates hold, and screens never show invented trips or money
 * (the money and seat rules are tested against Postgres in src/test/db/transport.test.ts).
 */
async function as(context: BrowserContext, persona: string, baseURL: string) {
  await context.addCookies([{ name: "jms-dev-persona", value: persona, url: baseURL }]);
}

test.describe("transport portals and gates", () => {
  const gated: [string, string, RegExp][] = [
    ["driver-pending", "/driver", /\/pending-approval$/],
    ["operator-pending", "/operator/fleet", /\/pending-approval$/],
    ["customer", "/operator", /\/app$/],
    ["customer", "/driver/scan", /\/app$/],
  ];
  for (const [persona, path, expected] of gated) {
    test(`${persona}: ${path} is blocked`, async ({ context, page, baseURL }) => {
      await as(context, persona, baseURL!);
      await page.goto(path);
      await expect(page).toHaveURL(expected);
    });
  }

  test("pending drivers can reach their documents from the status page", async ({ context, page, baseURL }) => {
    await as(context, "driver-pending", baseURL!);
    await page.goto("/pending-approval");
    await page.getByRole("link", { name: "Documents and status" }).click();
    await expect(page).toHaveURL(/\/partners\/apply\/driver$/);
    await expect(page.getByRole("heading", { name: "Drive passengers with JMS" })).toBeVisible();
  });

  const renders: [string, string, string][] = [
    ["customer", "/app", "Book a Ride"],
    ["driver", "/driver", "Driver"],
    ["operator", "/operator", "Operator"],
    ["transport-manager", "/admin/transport", "Transport operations"],
    ["transport-manager", "/admin/transport/services", "Services and compliance"],
    ["road-manager", "/admin/transport/approvals", "Operators, vehicles and drivers"],
    ["transport-manager", "/admin/transport/commercial", "Agreements, policies and charges"],
    ["transport-manager", "/admin/transport/network", "Terminals, routes and fares"],
    ["transport-manager", "/admin/transport/trips", "Trips"],
  ];
  for (const [persona, path, text] of renders) {
    test(`${persona}: ${path} renders`, async ({ context, page, baseURL }) => {
      await as(context, persona, baseURL!);
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.getByText(text).first()).toBeVisible();
    });
  }

  test("signed-out visitors see what operators need before applying", async ({ page }) => {
    await page.goto("/partners/apply/operator");
    await expect(page.getByRole("heading", { name: "What you'll need" })).toBeVisible();
    await expect(page.getByText("Passenger insurance")).toBeVisible();
  });
});
