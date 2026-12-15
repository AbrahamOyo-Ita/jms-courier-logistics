import type { ProhibitedItem, Severity } from "./prohibited-items";

/**
 * Prohibited goods screening (CLAUDE.md §A5 rule 10). Pure and deterministic, so the
 * same function runs in the browser (instant feedback while typing) and on the server
 * (the check that actually gates payment).
 *
 * Matching rules:
 * - case-insensitive, accents and punctuation ignored ("Li-ion" reads as "li ion");
 * - whole words only, so "gun" does not match "gunny sack" or "begun";
 * - simple plurals: "battery" matches "batteries", "box" matches "boxes", "gun" matches "guns";
 * - an entry's `exceptions` are removed before its keywords are tried, so "glue gun"
 *   does not trip the weapons entry (other entries still see the full text).
 *
 * Screening is a first line of defence, not a guarantee: staff review restricted
 * matches, and hub check-in can still refuse a parcel.
 */

export type ScreeningMatch = {
  id: string;
  category: string;
  severity: Severity;
  note: string;
  /** The keywords that matched, in list order. */
  keywords: string[];
};

export type ScreeningOutcome = "clear" | Severity;

/** Lower case, no accents, every run of non-alphanumerics collapsed to one space. */
export function normaliseDescription(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pluralPattern(word: string): string {
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}(?:y|ies)`;
  if (/(?:s|x|z|ch|sh)$/.test(word)) return `${word}(?:es)?`;
  return `${word}(?:s|es)?`;
}

/** Regex for a phrase: whole words, plural allowed on the last word. */
export function phraseRegex(phrase: string): RegExp {
  const words = normaliseDescription(phrase).split(" ").filter(Boolean);
  const body = words.map((w, i) => (i === words.length - 1 ? pluralPattern(w) : w)).join(" ");
  return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, "g");
}

type Compiled = { keywords: { keyword: string; re: RegExp }[]; exceptions: RegExp[] };
const compiled = new WeakMap<ProhibitedItem, Compiled>();

function compile(item: ProhibitedItem): Compiled {
  let c = compiled.get(item);
  if (!c) {
    c = {
      keywords: item.keywords.map((keyword) => ({ keyword, re: phraseRegex(keyword) })),
      exceptions: item.exceptions.map(phraseRegex),
    };
    compiled.set(item, c);
  }
  return c;
}

/**
 * Screens one item description against the list. Returns one match per entry that
 * fired, prohibited entries first, then in list order. An empty array means clear.
 */
export function screenDescription(text: string, list: readonly ProhibitedItem[]): ScreeningMatch[] {
  const normalised = normaliseDescription(text);
  if (!normalised) return [];
  const matches: ScreeningMatch[] = [];
  for (const item of list) {
    if (!item.isActive) continue;
    const { keywords, exceptions } = compile(item);
    // Pad with spaces so removed exceptions cannot glue neighbouring words together.
    let haystack = ` ${normalised} `;
    for (const re of exceptions) haystack = haystack.replace(re, " ");
    const hit = keywords.filter(({ re }) => {
      re.lastIndex = 0;
      return re.test(haystack);
    });
    if (hit.length) {
      matches.push({
        id: item.id,
        category: item.category,
        severity: item.severity,
        note: item.note,
        keywords: hit.map((h) => h.keyword),
      });
    }
  }
  const order = new Map(list.map((item, i) => [item.id, i]));
  return matches.sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "prohibited" ? -1 : 1) ||
      (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
  );
}

/** The strictest outcome among the matches. */
export function screeningOutcome(matches: readonly ScreeningMatch[]): ScreeningOutcome {
  if (matches.some((m) => m.severity === "prohibited")) return "prohibited";
  if (matches.length) return "restricted";
  return "clear";
}
