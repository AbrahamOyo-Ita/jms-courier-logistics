"use client";

import * as React from "react";

import { BelowFold } from "./below-fold";

/**
 * One section below the hero. It makes a tap on a link feel instant.
 *
 * On a first visit the server sends the finished section and this does nothing. On a tap inside
 * the site React would build the whole new page, a dozen sections, before showing any of it:
 * about a second on a mid-range phone. So the hero is shown at once, and the sections below it,
 * which are off the screen, follow one per frame.
 *
 * Two cases need the whole page at once, so that its height is right: going back, where the
 * browser returns to the old scroll position, and a link to a place further down a page.
 */
export function Part({ first = false, children }: { first?: boolean; children: React.ReactNode }) {
  const shown = useTurn();
  // The same element every time, so a section still waking up is not disturbed (see when-near.tsx).
  const content = React.useMemo(
    () => <React.Suspense fallback={first ? <BelowFold /> : null}>{children}</React.Suspense>,
    [first, children],
  );
  return shown ? content : first ? <BelowFold /> : null;
}

/** False until it is this section's turn to appear. */
export function useTurn() {
  /** True on the server and while React takes over the server's HTML. */
  const fromServer = React.useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  const [shown, setShown] = React.useState(() => fromServer || wholePage);
  React.useEffect(() => {
    if (shown) return;
    const show = () => setShown(true);
    waiting.push(show);
    if (waiting.length === 1) afterPaint(next);
    return () => {
      waiting = waiting.filter((w) => w !== show);
    };
  }, [shown]);
  return shown;
}

const never = () => () => {};

/** Sections still to come, in page order. */
let waiting: (() => void)[] = [];

function next() {
  const show = waiting.shift();
  if (!show) return;
  React.startTransition(show);
  if (waiting.length) afterPaint(next);
}

const afterPaint = (fn: () => void) =>
  document.hidden ? setTimeout(fn) : requestAnimationFrame(() => void setTimeout(fn));

let wholePage = false;

const BY_HAND = ["wheel", "touchstart", "keydown", "pointerdown"];

/**
 * A link to a place on another page. Next looks for the place once, as the page appears; when
 * its section is still on the way, Next stays at the top. This goes there as soon as it is in,
 * and holds it until it has stayed put for 20 looks in a row, unless the visitor moves first.
 * Looks, not seconds: on a slow phone the page can be too busy to look at all for a second or
 * more, and sections above the place may arrive in that time.
 */
function landOn(path: string, id: string) {
  const until = performance.now() + 8000;
  let steady = 0;
  const stop = () => {
    clearInterval(timer);
    for (const type of BY_HAND) window.removeEventListener(type, stop, true);
  };
  const timer = setInterval(() => {
    const place = location.pathname === path ? document.getElementById(id) : null;
    if (performance.now() > until) return stop();
    if (!place) return;
    const before = window.scrollY;
    const gap = place.getBoundingClientRect().top - (parseFloat(getComputedStyle(place).scrollMarginTop) || 0);
    if (Math.abs(gap) > 8) place.scrollIntoView({ behavior: "instant" });
    // A place near the end of a page cannot reach the top: not moving any more is enough.
    steady = Math.abs(window.scrollY - before) > 1 ? 0 : steady + 1;
    if (steady >= 20) stop();
  }, 50);
  for (const type of BY_HAND) window.addEventListener(type, stop, { capture: true, passive: true });
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => (wholePage = true), true);
  window.addEventListener(
    "click",
    (e) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      wholePage = Boolean(link?.hash);
      // The place it leads to may be on this page and still waiting.
      if (wholePage) for (const show of waiting.splice(0)) show();
      if (link && wholePage && link.origin === location.origin && link.pathname !== location.pathname)
        landOn(link.pathname, decodeURIComponent(link.hash.slice(1)));
    },
    true,
  );
}
