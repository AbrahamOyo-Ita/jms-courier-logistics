"use client";

import * as React from "react";

import { useChangedWords } from "@/components/marketing/words";
import { MAIN_NAV, type MainNavItem } from "@/lib/marketing/site-map";

/** The main menu with any changed wording. */
export function useNav(): MainNavItem[] {
  const words = useChangedWords();
  return React.useMemo(() => {
    if (!Object.keys(words).length) return MAIN_NAV;
    const t = (text: string) => words[text] ?? text;
    return MAIN_NAV.map((item) =>
      item.kind === "link"
        ? { ...item, label: t(item.label) }
        : {
            ...item,
            label: t(item.label),
            items: item.items.map((l) => ({
              ...l,
              label: t(l.label),
              description: l.description && t(l.description),
            })),
            featured: {
              ...item.featured,
              title: t(item.featured.title),
              body: t(item.featured.body),
              cta: t(item.featured.cta),
            },
          },
    );
  }, [words]);
}
