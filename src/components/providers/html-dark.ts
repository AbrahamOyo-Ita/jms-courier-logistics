"use client";

import { useSyncExternalStore } from "react";

/** Tracks the `.dark` class on <html> (set only by portal pages). */
export function useHtmlDark(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const obs = new MutationObserver(onChange);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      return () => obs.disconnect();
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}
