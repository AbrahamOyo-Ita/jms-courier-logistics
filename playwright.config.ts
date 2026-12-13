import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3100);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * E2E_SYSTEM_CHROME=1 drives the installed Google Chrome instead of Playwright's bundled
 * browsers (for machines Playwright no longer supports, e.g. macOS 12). WebKit is then
 * skipped locally; CI runs all three projects.
 */
const systemChrome = process.env.E2E_SYSTEM_CHROME === "1";
const chrome = systemChrome ? { channel: "chrome" as const } : {};

/**
 * E2E runs against a production build (`next start`) so the service worker and
 * manifest behave as they do for users. Mobile and desktop viewports per A4.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "mobile-chrome", use: { ...devices["Pixel 7"], ...chrome } },
    ...(systemChrome ? [] : [{ name: "mobile-safari", use: { ...devices["iPhone 14"] } }]),
    {
      name: "desktop-chrome",
      use: { ...devices["Desktop Chrome"], ...chrome, viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        // SHOW_PLACEHOLDER_CONTENT renders the labelled sample sections (testimonials,
        // partner logos) so the full 20-section home page is tested.
        command: `SHOW_PLACEHOLDER_CONTENT=true corepack pnpm build && SHOW_PLACEHOLDER_CONTENT=true ENABLE_DEV_UI=true PORTAL_DEV_PREVIEW=true corepack pnpm start -p ${PORT}`,
        url: baseURL,
        timeout: 300_000,
        reuseExistingServer: !process.env.CI,
      },
});
