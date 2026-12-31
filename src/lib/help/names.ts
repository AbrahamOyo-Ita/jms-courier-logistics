import { HELP_ARTICLES, HELP_CATEGORIES } from "@/content/help";

/** Page key → the wording other pages show to point at it. */
export const helpNames = (): Map<string, string[]> =>
  new Map([
    ...HELP_CATEGORIES.map((c) => [`support/${c.slug}`, [c.name, c.description]] as [string, string[]]),
    ...HELP_ARTICLES.map((a) => [`support/${a.category}/${a.slug}`, [a.title, a.excerpt]] as [string, string[]]),
  ]);
