"use client";

import * as React from "react";

/** Live media query. False on the server and during hydration. */
export function useMediaQuery(query: string): boolean {
  return React.useSyncExternalStore(
    React.useCallback(
      (notify) => {
        const mq = window.matchMedia(query);
        mq.addEventListener("change", notify);
        return () => mq.removeEventListener("change", notify);
      },
      [query],
    ),
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");
