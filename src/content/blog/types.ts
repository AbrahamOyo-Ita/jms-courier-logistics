import type { ProseSection } from "@/lib/content/prose";

/**
 * A blog article body. Card metadata (title, excerpt, cover, date) lives in
 * src/content/seed/blog-posts.json so it can move into the `blog_posts` table; the
 * body is structured prose so the table of contents and reading time are computed.
 */
export type BlogArticle = {
  slug: string;
  /** Standfirst shown above the first section. */
  intro: string;
  /** Three to five one-line takeaways, shown in a box before the body. */
  takeaways: string[];
  sections: ProseSection[];
  /** Site pages that help the reader act on the article. */
  tools: { href: string; label: string; body: string }[];
};
