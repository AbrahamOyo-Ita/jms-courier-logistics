import type { BlogPostCard } from "@/lib/content/schema";

/**
 * Blog listing logic, pure so it can be tested and shared by the server page and the
 * client browser. Filtering, search and pagination all run in the browser over the
 * full list (it is small and already in the static HTML), so the listing page stays
 * statically rendered and the URL (?category=&q=&page=) is kept in sync with
 * history.replaceState instead of server-side searchParams.
 */

export const POSTS_PER_PAGE = 6;

export type BlogListItem = BlogPostCard & {
  /** Lower-cased title, excerpt, category and section headings, for search. */
  searchText: string;
};

export type ListingState = { category: string | null; query: string; page: number };

export const EMPTY_STATE: ListingState = { category: null, query: "", page: 1 };

export function categorySlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normaliseSearch(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, " ")
    .trim();
}

export function buildSearchText(post: BlogPostCard, headings: readonly string[] = []): string {
  return normaliseSearch([post.title, post.excerpt, post.category, ...headings].join(" "));
}

export type BlogCategory = { name: string; slug: string; count: number };

/** Categories with post counts, most posts first, then alphabetical. */
export function blogCategories(posts: readonly BlogPostCard[]): BlogCategory[] {
  const counts = new Map<string, number>();
  for (const p of posts) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, slug: categorySlug(name), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Category filter plus search: every word of the query must appear somewhere. */
export function filterPosts<T extends BlogListItem>(
  posts: readonly T[],
  { category, query }: Pick<ListingState, "category" | "query">,
): T[] {
  const words = normaliseSearch(query).split(" ").filter(Boolean);
  return posts.filter(
    (p) => (!category || categorySlug(p.category) === category) && words.every((w) => p.searchText.includes(w)),
  );
}

export function paginate<T>(items: readonly T[], page: number, perPage = POSTS_PER_PAGE) {
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  return { items: items.slice((current - 1) * perPage, current * perPage), page: current, pageCount };
}

/** Same category first, then the newest of the rest; never the post itself. */
export function relatedPosts<T extends BlogPostCard>(post: BlogPostCard, all: readonly T[], limit = 3): T[] {
  const others = all.filter((p) => p.slug !== post.slug);
  const same = others.filter((p) => p.category === post.category);
  const rest = others.filter((p) => p.category !== post.category);
  return [...same, ...rest].slice(0, limit);
}

/** Newest first; ties keep their original order. */
export function sortNewest<T extends BlogPostCard>(posts: readonly T[]): T[] {
  return [...posts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function parseListingState(search: string, validCategories: readonly string[]): ListingState {
  const params = new URLSearchParams(search);
  const category = params.get("category");
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    category: category && validCategories.includes(category) ? category : null,
    query: (params.get("q") ?? "").slice(0, 100),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** Query string for the state, or "" when nothing is active. */
export function listingQueryString(state: ListingState): string {
  const params = new URLSearchParams();
  if (state.category) params.set("category", state.category);
  if (state.query.trim()) params.set("q", state.query.trim());
  if (state.page > 1) params.set("page", String(state.page));
  const s = params.toString();
  return s ? `?${s}` : "";
}
