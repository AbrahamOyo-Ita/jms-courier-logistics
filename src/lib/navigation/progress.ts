/**
 * Says "on its way" the moment a link is pressed. A page that is already in the browser opens
 * before anything shows; on a slow network, or in `pnpm dev`, the line at the top of the screen
 * shows that the press was received. Styles: `.nav-progress` in globals.css.
 *
 * It sets a mark on one element instead of using React state: React may be busy with the new
 * page, and state above the pages makes it rebuild sections that are not ready (app-providers).
 */
export const PROGRESS_ID = "nav-progress";

/** Never leave the line up for good, for example after a redirect back to the same page. */
const GIVE_UP_MS = 60_000;

let timer: ReturnType<typeof setTimeout> | undefined;

/** True when going to `href` opens another page, not a place on this one. */
export function opensAnotherPage(href: string, from: string): boolean {
  const to = new URL(href, from);
  const here = new URL(from);
  return to.origin === here.origin && to.pathname + to.search !== here.pathname + here.search;
}

/** Next calls this for every link, `router.push` and the back button (instrumentation-client.ts). */
export function pageRequested(href: string) {
  const line = document.getElementById(PROGRESS_ID);
  if (!line || !opensAnotherPage(href, window.location.href)) return;
  line.dataset.busy = "";
  clearTimeout(timer);
  timer = setTimeout(pageArrived, GIVE_UP_MS);
}

export function pageArrived() {
  clearTimeout(timer);
  delete document.getElementById(PROGRESS_ID)?.dataset.busy;
}
