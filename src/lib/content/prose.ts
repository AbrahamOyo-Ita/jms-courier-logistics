/**
 * Structured long-form content (legal pages, blog articles, help articles). Kept as data
 * rather than MDX so the same text can move into the CMS unchanged and the table of
 * contents and reading time are computed, not hand-written.
 */
export type ProseBlock =
  string | { list: string[] } | { ordered: string[] } | { note: string; title?: string } | { placeholder: string };

export type ProseSection = { id: string; heading: string; body: ProseBlock[] };

function blockText(b: ProseBlock): string {
  if (typeof b === "string") return b;
  if ("list" in b) return b.list.join(" ");
  if ("ordered" in b) return b.ordered.join(" ");
  if ("note" in b) return `${b.title ?? ""} ${b.note}`;
  return b.placeholder;
}

export function wordCount(sections: ProseSection[]): number {
  return sections
    .flatMap((s) => [s.heading, ...s.body.map(blockText)])
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
}

/** Reading time at 220 words a minute, at least 1 minute. */
export function readingMinutes(sections: ProseSection[]): number {
  return Math.max(1, Math.round(wordCount(sections) / 220));
}

/** Plain text for search indexes and JSON-LD descriptions. */
export function plainText(sections: ProseSection[]): string {
  return sections.map((s) => [s.heading, ...s.body.map(blockText)].join(" ")).join(" ");
}
