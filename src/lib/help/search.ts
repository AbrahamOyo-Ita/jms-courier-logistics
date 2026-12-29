/**
 * Help-centre search. The index is built on the server (articles and FAQs) and sent to
 * the client, where `searchHelp` ranks it as the user types. Pure, so it is unit-tested.
 */

export type HelpSearchEntry = {
  kind: "article" | "faq";
  title: string;
  href: string;
  /** Category display name. */
  category: string;
  excerpt: string;
  keywords: string[];
};

export type HelpSearchResult = HelpSearchEntry & { score: number };

/** Lowercase, strip accents and punctuation, collapse spaces. Keeps dashes in IDs like JMS-NG-GH. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "can",
  "do",
  "does",
  "for",
  "how",
  "i",
  "is",
  "it",
  "my",
  "of",
  "on",
  "or",
  "the",
  "to",
  "what",
  "when",
  "where",
  "why",
  "with",
  "you",
]);

/** Query terms worth matching: normalised, de-duplicated, stop words dropped (unless nothing else is left). */
export function queryTerms(query: string): string[] {
  const all = normalise(query).split(" ").filter(Boolean);
  const meaningful = all.filter((t) => !STOP_WORDS.has(t));
  return [...new Set(meaningful.length ? meaningful : all)];
}

function words(text: string): string[] {
  return normalise(text).split(" ").filter(Boolean);
}

/** Score of one term against one field: whole word beats prefix beats substring. */
function termScore(term: string, fieldWords: string[], fieldText: string, weight: number): number {
  if (fieldWords.includes(term)) return weight * 3;
  if (fieldWords.some((w) => w.startsWith(term))) return weight * 2;
  if (term.length >= 3 && fieldText.includes(term)) return weight;
  return 0;
}

/**
 * Relevance of one entry for a query. Every term must match somewhere (AND), otherwise
 * the score is 0. Title matches weigh most, then keywords, category and excerpt. An exact
 * phrase in the title earns a bonus, and articles edge out FAQs on a tie.
 */
export function scoreEntry(entry: HelpSearchEntry, query: string): number {
  const terms = queryTerms(query);
  if (terms.length === 0) return 0;

  const fields = [
    { text: normalise(entry.title), weight: 10 },
    { text: normalise(entry.keywords.join(" ")), weight: 6 },
    { text: normalise(entry.category), weight: 4 },
    { text: normalise(entry.excerpt), weight: 2 },
  ].map((f) => ({ ...f, words: words(f.text) }));

  let total = 0;
  for (const term of terms) {
    let best = 0;
    for (const f of fields) best = Math.max(best, termScore(term, f.words, f.text, f.weight));
    if (best === 0) return 0;
    total += best;
  }

  const phrase = normalise(query);
  if (terms.length > 1 && fields[0].text.includes(phrase)) total += 15;
  if (entry.kind === "article") total += 1;
  return total;
}

/** Ranked matches for a query, best first. Ties keep index order. Empty query: no results. */
export function searchHelp(index: readonly HelpSearchEntry[], query: string, limit = 8): HelpSearchResult[] {
  if (!normalise(query)) return [];
  return index
    .map((entry, i) => ({ entry, i, score: scoreEntry(entry, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((r) => ({ ...r.entry, score: r.score }));
}
