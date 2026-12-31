import { expect, test, type Page } from "@playwright/test";

/** lib/forms/early-input.ts: typing and pressing before the page's code has arrived. */
test.describe("before the page has started", () => {
  // What matters is that nothing is lost, not how soon a busy test computer gets there.
  const answered = { timeout: 20_000 };
  test.use({ serviceWorkers: "block" });

  /** Holds the page's code back, as a slow phone does. */
  const slow = async (page: Page, path: string) => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route(/\/_next\/static\/.+\.js/, async (route) => {
      await held;
      await route.continue().catch(() => undefined);
    });
    await page.goto(path, { waitUntil: "commit" });
    return release;
  };

  test("a press on See prices is answered, not lost", async ({ page }) => {
    const release = await slow(page, "/#quote");
    await page.getByRole("button", { name: "See prices" }).click();
    release();
    await expect(page.getByText("Choose a destination city")).toBeVisible(answered);
    await expect(page).toHaveURL(/\/#quote$/);
  });

  test("what someone typed in the contact form stays", async ({ page }) => {
    const release = await slow(page, "/contact#contact-form");
    await page.getByLabel("Your name").fill("Ada");
    await page.getByLabel("Message").fill("Where is my parcel?");
    await page.getByRole("button", { name: "Send message" }).click();
    release();
    // Sent as typed: the only complaint is about the fields left empty.
    await expect(page.getByText(/valid email/i).first()).toBeVisible(answered);
    await expect(page.getByLabel("Your name")).toHaveValue("Ada");
    await expect(page.getByLabel("Message")).toHaveValue("Where is my parcel?");
    await expect(page).toHaveURL(/\/contact#contact-form$/);
  });
});
