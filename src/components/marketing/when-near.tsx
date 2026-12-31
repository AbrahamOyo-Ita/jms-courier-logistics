"use client";

import * as React from "react";

import { useTurn } from "@/components/marketing/page/part";

/**
 * Holds back the script of a section until the reader is close to it. The section itself is in
 * the page from the start, sent by the server, so it can be seen, searched and read aloud. Only
 * making it interactive waits, which keeps the first seconds free on a slow phone.
 *
 * `section` is the id of its heading (or of the section). A press, a key, focus or text inside
 * it opens it at once, before React sees the event. Someone can also get there before this part
 * of the page runs at all, so it opens too if the cursor is already inside. Text entered before
 * then is in the box, but no event says so: a box that keeps its text in state must read it once
 * when it starts (see the search in network/coverage-board.tsx).
 *
 * A click, a key or the back button anywhere else opens it a moment later. This is not optional:
 * React holds back a change of address until every part that stays on the page is awake. A link
 * to another page does not wait for it, because these sections leave with their page. For the
 * same reason, never use this in a layout: the footer once held up every link on the site.
 *
 * While a menu or dialog covers the page nothing wakes: the phone is busy opening it, and the
 * marks it puts on the page behind would not match the server's HTML.
 *
 * It works through hydration: until the gate opens, the content asks React to wait, and React
 * leaves the server's HTML as it is. On a page opened from inside the site there is no such
 * HTML, so there is nothing to wait for and the content takes its turn (page/part.tsx).
 */
export function WhenNear({ section, children }: { section: string; children: React.ReactNode }) {
  const [gate] = React.useState(createGate);
  const shown = useTurn();
  React.useEffect(() => {
    const target = document.getElementById(section)?.closest("section");
    if (!target || target.contains(document.activeElement)) return gate.open();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      clearTimeout(timer);
      if (isCovered(target)) timer = setTimeout(wake, 200);
      else gate.open();
    };
    const near = new IntersectionObserver(([e]) => e?.isIntersecting && wake(), { rootMargin: "700px 0px" });
    near.observe(target);
    const touched = (e: Event) => e.target instanceof Node && target.contains(e.target) && gate.open();
    // On `window`, capturing: these run before React's own listeners.
    const options = { capture: true, passive: true };
    const elsewhere = () => (timer ??= setTimeout(wake, 400));
    for (const type of INSIDE) window.addEventListener(type, touched, options);
    for (const type of ANYWHERE) window.addEventListener(type, elsewhere, options);
    const stop = () => {
      near.disconnect();
      clearTimeout(timer);
      for (const type of INSIDE) window.removeEventListener(type, touched, options);
      for (const type of ANYWHERE) window.removeEventListener(type, elsewhere, options);
    };
    void gate.opened.then(stop);
    return stop;
  }, [gate, section]);

  // The same element every time. This component renders again right after hydration (useTurn), and
  // a sleeping part that is handed something new cannot wake: React builds all of it again instead.
  const content = React.useMemo(
    () => (
      <React.Suspense>
        <Wait gate={gate}>{children}</Wait>
      </React.Suspense>
    ),
    [gate, children],
  );
  return shown ? content : null;
}

/** Radix marks everything behind an open dialog. */
const COVERED = "[data-aria-hidden]";
const isCovered = (el: Element) => Boolean(el.closest(COVERED) ?? el.querySelector(COVERED));

const INSIDE = ["pointerdown", "click", "keydown", "focusin", "input"] as const;
const ANYWHERE = ["click", "keydown", "submit", "popstate"] as const;

type Gate = { isOpen: boolean; opened: Promise<void>; open: () => void };

function createGate(): Gate {
  let resolve = () => {};
  const opened = new Promise<void>((done) => (resolve = done));
  const gate: Gate = {
    isOpen: false,
    opened,
    open: () => {
      gate.isOpen = true;
      resolve();
    },
  };
  return gate;
}

const never = () => () => {};

function Wait({ gate, children }: { gate: Gate; children: React.ReactNode }) {
  /** True only while React takes over the server's HTML. */
  const hydrating = React.useSyncExternalStore(
    never,
    () => false,
    () => typeof window !== "undefined",
  );
  if (hydrating && !gate.isOpen) React.use(gate.opened);
  return children;
}
