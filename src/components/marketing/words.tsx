"use client";

import * as React from "react";

/**
 * Wording inside interactive parts (forms, the route board, the menus), changed in the
 * dashboard. `const t = useWords()` and then `t("Built-in words")`; the content editor finds
 * them by that call (scripts/scan-page-text.mjs). Empty until someone changes something, and
 * then only the changed words are sent to the browser.
 */
const Changed = React.createContext<Record<string, string>>({});

/** Adds to the words from further up: the layout gives the shared ones, each page its own. */
export function Words({ words, children }: { words: Record<string, string>; children: React.ReactNode }) {
  const above = React.useContext(Changed);
  const all = React.useMemo(() => ({ ...above, ...words }), [above, words]);
  return <Changed.Provider value={all}>{children}</Changed.Provider>;
}

export const useChangedWords = () => React.useContext(Changed);

export function useWords(): (text: string) => string {
  const words = React.useContext(Changed);
  return (text) => words[text] ?? text;
}
