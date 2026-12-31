import type { Page } from "@playwright/test";

/**
 * How many pixels the page is wider than the screen; 0 or less means it fits. Measured against
 * the screen the test asked for: a phone in Chrome zooms out to fit a page that is too wide, and
 * `window.innerWidth` grows with it, so the page would always seem to fit.
 */
export const tooWide = (page: Page) =>
  page.evaluate((width) => document.documentElement.scrollWidth - width, page.viewportSize()!.width);
