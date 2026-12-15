import type { ProseSection } from "@/lib/content/prose";

/** Help-centre categories (BUILD_PROMPT Phase 1B, /support). */
export const HELP_CATEGORY_SLUGS = [
  "shipping",
  "tracking",
  "payments",
  "customs",
  "business",
  "riders-and-partners",
  "account",
] as const;

export type HelpCategorySlug = (typeof HELP_CATEGORY_SLUGS)[number];

export type HelpCategory = {
  slug: HelpCategorySlug;
  name: string;
  description: string;
};

export type HelpArticle = {
  slug: string;
  category: HelpCategorySlug;
  title: string;
  /** One or two sentences, used in cards, search results and meta descriptions. */
  excerpt: string;
  /** Extra search terms people actually type (synonyms, Nigerian usage). */
  keywords: string[];
  /** ISO date the article was last reviewed. */
  updatedAt: string;
  /** Shown on the help-centre home under "Popular articles". */
  popular?: boolean;
  sections: ProseSection[];
};
