import "server-only";

import { getArticle } from "@/content/blog";
import { getLatestPosts } from "@/server/content/repository";
import { buildSearchText, sortNewest, type BlogListItem } from "@/components/marketing/editorial/blog-filter";

/**
 * Every visible post that has an article body, newest first. Card metadata comes from
 * the CMS (`blog_posts`) or the JSON seed; draft (placeholder) posts are hidden in
 * production by the content repository, so the blog shows its empty state until JMS
 * approves the articles.
 */
export async function getBlogPosts(): Promise<BlogListItem[]> {
  const cards = await getLatestPosts(500);
  return sortNewest(cards).flatMap((c) => {
    const article = getArticle(c.slug);
    return article
      ? [
          {
            ...c,
            searchText: buildSearchText(
              c,
              article.sections.map((s) => s.heading),
            ),
          },
        ]
      : [];
  });
}
