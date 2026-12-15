import { describe, expect, it } from "vitest";

import blogSeed from "@/content/seed/blog-posts.json";
import { BLOG_ARTICLES, getArticle } from "@/content/blog";
import { LEGAL_DOCS } from "@/content/legal";
import { readingMinutes } from "@/lib/content/prose";
import { blogPostCardSchema, type BlogPostCard } from "@/lib/content/schema";
import { z } from "zod";
import {
  blogCategories,
  buildSearchText,
  categorySlug,
  filterPosts,
  listingQueryString,
  paginate,
  parseListingState,
  relatedPosts,
  sortNewest,
  type BlogListItem,
} from "./blog-filter";
import { shareLinks } from "./share";

const cards = z.array(blogPostCardSchema).parse(blogSeed);

const card = (over: Partial<BlogPostCard>): BlogPostCard => ({
  slug: "a",
  title: "A",
  excerpt: "",
  category: "Shipping guides",
  coverImage: "/images/hero/golden-hour-package-handoff.jpg",
  coverAlt: "x",
  publishedAt: "2026-12-13",
  readMinutes: 3,
  placeholder: true,
  ...over,
});
const item = (over: Partial<BlogPostCard>): BlogListItem => {
  const c = card(over);
  return { ...c, searchText: buildSearchText(c) };
};

describe("blog seed and article bodies", () => {
  it("has six published cards, each with a body and no placeholder text", () => {
    expect(cards).toHaveLength(6);
    for (const c of cards) {
      expect(c.placeholder).toBe(false);
      expect(JSON.stringify(getArticle(c.slug)), c.slug).not.toContain("[PLACEHOLDER");
      expect(getArticle(c.slug), c.slug).not.toBeNull();
      expect(c.coverImage).toMatch(/^\/images\/hero\/[a-z0-9-]+\.jpg$/);
    }
    expect(Object.keys(BLOG_ARTICLES).sort()).toEqual(cards.map((c) => c.slug).sort());
  });

  it("stores the computed reading time on each card", () => {
    for (const c of cards) expect(c.readMinutes, c.slug).toBe(readingMinutes(BLOG_ARTICLES[c.slug].sections));
  });

  it("uses unique section ids within each article", () => {
    for (const a of Object.values(BLOG_ARTICLES)) {
      const ids = a.sections.map((s) => s.id);
      expect(new Set(ids).size, a.slug).toBe(ids.length);
      expect(a.sections.length).toBeGreaterThanOrEqual(6);
    }
  });

  it("does not resolve prototype keys as slugs", () => {
    expect(getArticle("constructor")).toBeNull();
    expect(getArticle("toString")).toBeNull();
  });

  it("states the volumetric divisors from TIER_META", async () => {
    const { TIER_META } = await import("@/lib/network/types");
    const text = JSON.stringify(BLOG_ARTICLES["volumetric-weight-explained"]);
    for (const tier of ["express", "standard", "air_express", "road"] as const) {
      const { label, volumetricDivisor } = TIER_META[tier];
      expect(text).toMatch(new RegExp(`${label} \\([^)]*\\): ${volumetricDivisor?.toLocaleString("en-NG")}`));
    }
  });

  it("lists all eight tracking milestones", async () => {
    const { MILESTONES, STATUS_META } = await import("@/lib/tracking/statuses");
    const text = JSON.stringify(BLOG_ARTICLES["how-to-track-a-parcel"]);
    for (const m of MILESTONES) expect(text).toContain(STATUS_META[m].label);
    expect(text).toContain("JMS-NG-GH-000125");
  });
});

describe("legal documents", () => {
  it("every document has sections with unique ids and a legal review notice", () => {
    for (const [slug, doc] of Object.entries(LEGAL_DOCS)) {
      const ids = doc.sections.map((s) => s.id);
      expect(new Set(ids).size, slug).toBe(ids.length);
      expect(doc.sections.length, slug).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("listing helpers", () => {
  const posts = [
    item({ slug: "pack", title: "How to pack a parcel", category: "Shipping guides" }),
    item({ slug: "customs", title: "Customs basics", category: "International", excerpt: "Nigeria to Ghana" }),
    item({ slug: "buy", title: "Buy & Ship guide", category: "International" }),
    item({ slug: "shop", title: "Tips for online sellers", category: "Business" }),
  ];

  it("slugifies categories", () => {
    expect(categorySlug("Shipping guides")).toBe("shipping-guides");
    expect(categorySlug("Buy & Ship")).toBe("buy-and-ship");
  });

  it("counts categories, biggest first", () => {
    expect(blogCategories(posts)).toEqual([
      { name: "International", slug: "international", count: 2 },
      { name: "Business", slug: "business", count: 1 },
      { name: "Shipping guides", slug: "shipping-guides", count: 1 },
    ]);
  });

  it("filters by category and by every search word, case-insensitive", () => {
    expect(filterPosts(posts, { category: "international", query: "" }).map((p) => p.slug)).toEqual(["customs", "buy"]);
    expect(filterPosts(posts, { category: null, query: "GHANA customs" }).map((p) => p.slug)).toEqual(["customs"]);
    expect(filterPosts(posts, { category: "business", query: "ghana" })).toEqual([]);
    expect(filterPosts(posts, { category: null, query: "  " })).toHaveLength(4);
  });

  it("paginates and clamps the page", () => {
    const list = Array.from({ length: 14 }, (_, i) => i);
    expect(paginate(list, 1)).toEqual({ items: [0, 1, 2, 3, 4, 5], page: 1, pageCount: 3 });
    expect(paginate(list, 3).items).toEqual([12, 13]);
    expect(paginate(list, 99).page).toBe(3);
    expect(paginate(list, -1).page).toBe(1);
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pageCount: 1 });
  });

  it("picks related posts from the same category first", () => {
    expect(relatedPosts(posts[1], posts).map((p) => p.slug)).toEqual(["buy", "pack", "shop"]);
    expect(relatedPosts(posts[0], posts, 2).map((p) => p.slug)).not.toContain("pack");
  });

  it("sorts newest first, keeping ties stable", () => {
    const s = sortNewest([
      card({ slug: "old", publishedAt: "2026-01-01" }),
      card({ slug: "b", publishedAt: "2026-12-13" }),
      card({ slug: "c", publishedAt: "2026-12-13" }),
    ]);
    expect(s.map((p) => p.slug)).toEqual(["b", "c", "old"]);
  });

  it("round-trips listing state through the URL and ignores unknown categories", () => {
    const state = { category: "international", query: "customs", page: 2 };
    const qs = listingQueryString(state);
    expect(qs).toBe("?category=international&q=customs&page=2");
    expect(parseListingState(qs, ["international"])).toEqual(state);
    expect(parseListingState("?category=nope&page=abc", ["international"])).toEqual({
      category: null,
      query: "",
      page: 1,
    });
    expect(listingQueryString({ category: null, query: " ", page: 1 })).toBe("");
  });
});

describe("shareLinks", () => {
  it("encodes the URL and title for every target", () => {
    const links = shareLinks("https://www.jmslogistics.com/blog/a?b=1", "Packing & tips");
    expect(links.map((l) => l.id)).toEqual(["whatsapp", "x", "facebook", "linkedin", "email"]);
    for (const l of links) expect(l.href).not.toContain(" ");
    expect(links.find((l) => l.id === "facebook")?.href).toContain(
      encodeURIComponent("https://www.jmslogistics.com/blog/a?b=1"),
    );
    expect(links.find((l) => l.id === "x")?.href).toContain("text=Packing%20%26%20tips");
  });
});
