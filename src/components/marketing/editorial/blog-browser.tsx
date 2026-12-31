"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  EMPTY_STATE,
  filterPosts,
  listingQueryString,
  paginate,
  parseListingState,
  type BlogCategory,
  type BlogListItem,
  type ListingState,
} from "./blog-filter";
import { PostCard } from "./post-card";
import { useWords } from "@/components/marketing/words";

/** Event fired by <CategoryLink> elsewhere on the page to set the category filter. */
export const BLOG_CATEGORY_EVENT = "jms:blog-category";

function scrollToList(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/**
 * Search, category filter and pagination over the full post list, all client-side.
 * The first page of every post is in the static HTML; the URL query (?category=&q=&page=)
 * is read after hydration and kept in sync, so filtered views can be shared.
 */
export function BlogBrowser({
  posts,
  categories,
  featuredSlug,
  sectionId,
}: {
  posts: BlogListItem[];
  categories: BlogCategory[];
  featuredSlug: string | null;
  /** id of the surrounding section, for scrolling back to the top of the list. */
  sectionId: string;
}) {
  const t = useWords();
  const id = React.useId();
  const [state, setState] = React.useState<ListingState>(EMPTY_STATE);
  const valid = React.useMemo(() => categories.map((c) => c.slug), [categories]);

  React.useEffect(() => {
    const read = () => setState(parseListingState(window.location.search, valid));
    read();
    const onCategory = (e: Event) => {
      const slug = (e as CustomEvent<string | null>).detail;
      setState({ ...EMPTY_STATE, category: slug && valid.includes(slug) ? slug : null });
    };
    window.addEventListener("popstate", read);
    window.addEventListener(BLOG_CATEGORY_EVENT, onCategory);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener(BLOG_CATEGORY_EVENT, onCategory);
    };
  }, [valid]);

  const update = (next: Partial<ListingState>, scroll = false) => {
    const s = { ...state, ...next };
    setState(s);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${listingQueryString(s)}`);
    if (scroll) scrollToList(sectionId);
  };

  const active = Boolean(state.category || state.query.trim());
  const pool = active ? posts : posts.filter((p) => p.slug !== featuredSlug);
  const filtered = filterPosts(pool, state);
  const pg = paginate(filtered, state.page);
  const categoryName = categories.find((c) => c.slug === state.category)?.name;

  const status =
    filtered.length === 0
      ? "No articles found"
      : `${filtered.length === 1 ? "1 article" : `${filtered.length} articles`}${categoryName ? ` in ${categoryName}` : ""}${
          state.query.trim() ? ` matching "${state.query.trim()}"` : ""
        }${pg.pageCount > 1 ? `, page ${pg.page} of ${pg.pageCount}` : ""}`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex w-full flex-col gap-2 lg:max-w-md">
          <label htmlFor={`${id}-q`} className="text-sm font-semibold text-slate-900">
            {t("Search articles")}
          </label>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
            />
            <Input
              id={`${id}-q`}
              type="search"
              value={state.query}
              maxLength={100}
              onChange={(e) => update({ query: e.target.value, page: 1 })}
              placeholder={t("Customs, packing, tracking…")}
              className="pl-10"
              autoComplete="off"
            />
          </div>
        </div>
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          {[{ name: "All", slug: null as string | null, count: posts.length }, ...categories].map((c) => {
            const pressed = state.category === c.slug;
            return (
              <button
                key={c.slug ?? "all"}
                type="button"
                aria-pressed={pressed}
                onClick={() => update({ category: c.slug, page: 1 })}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none",
                  pressed
                    ? "border-blue-700 bg-blue-700 text-white"
                    : "border-slate-100 bg-white text-slate-700 hover:border-blue-500/40",
                )}
              >
                {c.name}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    pressed ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
                  )}
                >
                  {c.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p role="status" className="text-sm text-slate-600">
        {status}
      </p>

      {pg.items.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pg.items.map((p) => (
            <li key={p.slug}>
              <PostCard post={p} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-slate-400/60 bg-white p-10 text-center">
          <p className="font-display text-xl font-bold text-slate-900">{t("Nothing matches that search yet.")}</p>
          <p className="max-w-md text-slate-600">
            {t("Try a different word or another category. If there is a topic you would like us to cover, tell us.")}
          </p>
          <Button type="button" variant="outline" onClick={() => update(EMPTY_STATE)}>
            <X aria-hidden />
            {t("Clear search and filters")}
          </Button>
        </div>
      )}

      {pg.pageCount > 1 ? (
        <nav aria-label="Article pages" className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={pg.page === 1}
            onClick={() => update({ page: pg.page - 1 }, true)}
            aria-label="Previous page"
          >
            <ChevronLeft aria-hidden />
          </Button>
          {Array.from({ length: pg.pageCount }, (_, i) => i + 1).map((n) => (
            <Button
              key={n}
              type="button"
              size="icon"
              variant={n === pg.page ? "primary" : "outline"}
              aria-current={n === pg.page ? "page" : undefined}
              aria-label={`Page ${n}`}
              onClick={() => update({ page: n }, true)}
            >
              {n}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={pg.page === pg.pageCount}
            onClick={() => update({ page: pg.page + 1 }, true)}
            aria-label="Next page"
          >
            <ChevronRight aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

/** Link that sets the listing's category filter in place (falls back to a normal link). */
export function CategoryLink({
  slug,
  sectionId,
  className,
  children,
}: {
  slug: string;
  sectionId: string;
  className?: string;
  children: React.ReactNode;
}) {
  const href = `/blog?category=${encodeURIComponent(slug)}#${sectionId}`;
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        window.history.pushState(window.history.state, "", `/blog?category=${encodeURIComponent(slug)}`);
        window.dispatchEvent(new CustomEvent(BLOG_CATEGORY_EVENT, { detail: slug }));
        scrollToList(sectionId);
      }}
    >
      {children}
    </a>
  );
}
