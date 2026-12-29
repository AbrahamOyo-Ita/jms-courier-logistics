import type { Faq } from "@/lib/content/schema";
import { plainText } from "@/lib/content/prose";
import { HELP_ARTICLES, HELP_CATEGORIES, helpCategoryName } from "@/content/help";
import type { HelpArticle, HelpCategorySlug } from "./types";
import type { HelpSearchEntry } from "./search";
import { faqAnchor, faqGroupFor } from "./faq-groups";

export function articleHref(a: Pick<HelpArticle, "category" | "slug">): string {
  return `/support/${a.category}/${a.slug}`;
}

export function getHelpArticle(
  category: string,
  slug: string,
  articles: readonly HelpArticle[] = HELP_ARTICLES,
): HelpArticle | undefined {
  return articles.find((a) => a.category === category && a.slug === slug);
}

export function articlesInCategory(
  category: HelpCategorySlug,
  articles: readonly HelpArticle[] = HELP_ARTICLES,
): HelpArticle[] {
  return articles.filter((a) => a.category === category);
}

export function popularArticles(articles: readonly HelpArticle[] = HELP_ARTICLES): HelpArticle[] {
  return articles.filter((a) => a.popular);
}

/**
 * Related articles: others in the same category first, then articles elsewhere that
 * share keywords, best overlap first. Never includes the article itself.
 */
export function relatedArticles(
  article: HelpArticle,
  limit = 3,
  articles: readonly HelpArticle[] = HELP_ARTICLES,
): HelpArticle[] {
  const mine = new Set(article.keywords.map((k) => k.toLowerCase()));
  const overlap = (a: HelpArticle) => a.keywords.filter((k) => mine.has(k.toLowerCase())).length;
  const others = articles.filter((a) => a.slug !== article.slug);
  const same = others.filter((a) => a.category === article.category);
  const elsewhere = others
    .filter((a) => a.category !== article.category)
    .map((a, i) => ({ a, i, n: overlap(a) }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n || x.i - y.i)
    .map((x) => x.a);
  return [...same, ...elsewhere].slice(0, limit);
}

/** Search index for the help-centre search box: every article and every active FAQ. */
export function buildHelpIndex(
  faqs: readonly Pick<Faq, "id" | "question" | "answer" | "category">[],
  articles: readonly HelpArticle[] = HELP_ARTICLES,
): HelpSearchEntry[] {
  const articleEntries: HelpSearchEntry[] = articles.map((a) => ({
    kind: "article",
    title: a.title,
    href: articleHref(a),
    category: helpCategoryName(a.category),
    excerpt: a.excerpt,
    // Section headings are good search terms too; the body text would bloat the payload.
    keywords: [...a.keywords, ...a.sections.map((s) => s.heading)],
  }));
  const faqEntries: HelpSearchEntry[] = faqs.map((f) => ({
    kind: "faq",
    title: f.question,
    href: `/faq#${faqAnchor(f.id)}`,
    category: faqGroupFor(f.category).label,
    excerpt: f.answer.length > 160 ? `${f.answer.slice(0, 157).trimEnd()}…` : f.answer,
    keywords: [helpCategoryName(faqGroupFor(f.category).helpCategory)],
  }));
  return [...articleEntries, ...faqEntries];
}

/** Meta description for an article: its excerpt, or the start of its text. */
export function articleDescription(a: HelpArticle): string {
  return a.excerpt || plainText(a.sections).slice(0, 155);
}

export { HELP_ARTICLES, HELP_CATEGORIES };
