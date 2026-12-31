import { imageAddress } from "./validation";
import { slots } from "./fill";
import { SEO_DESCRIPTION, SEO_TITLE } from "./page-keys";
import type { TextItem, TextPage } from "./page-catalog";

/** Google cuts titles near 60 characters and descriptions near 160; the site name is added to titles. */
export const SEO_LIMITS = { title: 70, description: 200 } as const;

/** Where a text sits on the page, or null if the page has no such wording. */
export function findItem(page: TextPage, original: string): TextItem | null {
  if (page.seo && original === SEO_TITLE) return { text: page.seo.title, kind: "heading", max: SEO_LIMITS.title };
  if (page.seo && original === SEO_DESCRIPTION)
    return { text: page.seo.description, kind: "text", max: SEO_LIMITS.description };
  for (const s of page.sections) for (const i of s.items) if (i.text === original) return i;
  return null;
}

/** What is wrong with a new wording, in words staff can act on, or null when it is fine. */
export function problemWith(item: TextItem, value: string): string | null {
  const short = item.text.length > 40 ? `${item.text.slice(0, 40)}…` : item.text;
  if (!value.trim()) return `“${short}” can't be empty. Write new wording, or put the original back.`;
  if (item.kind === "image") return imageAddress.safeParse(value).success ? null : "Upload the photo here first.";
  if (value.length > item.max) return `“${short}” is too long: ${value.length} of ${item.max} characters.`;
  const lost = slots(item.text).filter((s) => !slots(value).includes(s));
  if (lost.length) return `Keep {${lost[0]}} in “${short}”. The site puts a live value there.`;
  return null;
}

/** Words beside a link carry their own space ("Claims follow our "). Editors never see it, so it is kept for them. */
export const sameEdges = (original: string, value: string): string =>
  `${/^\s*/.exec(original)![0]}${value.trim()}${/\s*$/.exec(original)![0]}`;
