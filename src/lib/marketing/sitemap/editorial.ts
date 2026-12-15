import { z } from "zod";

import blogSeed from "@/content/seed/blog-posts.json";
import { BLOG_ARTICLES } from "@/content/blog";
import { LEGAL_SLUGS } from "@/content/legal";
import { blogPostCardSchema } from "@/lib/content/schema";
import { showPlaceholders, visibleRows } from "@/lib/content/visibility";

type SitemapPath = { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" | "yearly" };

/**
 * Public URLs of the editorial group: /blog, each article, and /legal/*. Articles are
 * listed only when they have a body and are visible (draft articles are hidden in
 * production, same rule as the blog itself).
 */
export function editorialPaths(env: Record<string, string | undefined> = process.env): SitemapPath[] {
  const posts = visibleRows(z.array(blogPostCardSchema).parse(blogSeed), showPlaceholders(env)).filter((p) =>
    Object.hasOwn(BLOG_ARTICLES, p.slug),
  );
  return [
    { path: "/blog", priority: 0.6, changeFrequency: "weekly" },
    ...posts.map((p) => ({ path: `/blog/${p.slug}`, priority: 0.5, changeFrequency: "monthly" as const })),
    ...LEGAL_SLUGS.map((slug) => ({ path: `/legal/${slug}`, priority: 0.3, changeFrequency: "yearly" as const })),
  ];
}
