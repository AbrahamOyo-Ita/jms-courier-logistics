import { describe, expect, it } from "vitest";

import faqSeed from "@/content/seed/faqs.json";
import { faqSchema } from "@/lib/content/schema";
import { MILESTONES, STATUS_META } from "@/lib/tracking/statuses";
import { TIER_META } from "@/lib/network/types";
import { plainText } from "@/lib/content/prose";
import { HELP_CATEGORY_SLUGS } from "./types";
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  articleHref,
  articlesInCategory,
  buildHelpIndex,
  getHelpArticle,
  relatedArticles,
} from "./articles";
import { FAQ_GROUPS, faqGroupFor, filterFaqs, groupFaqs } from "./faq-groups";
import { searchHelp } from "./search";

const faqs = faqSeed.map((f) => faqSchema.parse(f));

describe("help articles", () => {
  it("has 2 or more articles in every category, and every category is defined", () => {
    expect(HELP_CATEGORIES.map((c) => c.slug)).toEqual([...HELP_CATEGORY_SLUGS]);
    for (const slug of HELP_CATEGORY_SLUGS) expect(articlesInCategory(slug).length).toBeGreaterThanOrEqual(2);
  });

  it("has unique slugs and unique section ids per article", () => {
    const slugs = HELP_ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const a of HELP_ARTICLES) {
      const ids = a.sections.map((s) => s.id);
      expect(new Set(ids).size, a.slug).toBe(ids.length);
      expect(a.sections.length, a.slug).toBeGreaterThanOrEqual(2);
    }
  });

  it("uses no em dashes in copy", () => {
    for (const a of HELP_ARTICLES) expect(`${a.title} ${a.excerpt} ${plainText(a.sections)}`, a.slug).not.toMatch(/—/);
  });

  it("states the eight tracking milestones exactly as the status vocabulary does", () => {
    const stages = getHelpArticle("tracking", "tracking-stages-explained");
    expect(stages).toBeDefined();
    const text = plainText(stages!.sections);
    for (const m of MILESTONES) expect(text).toContain(STATUS_META[m].label);
  });

  it("quotes the volumetric divisors from TIER_META", () => {
    const text = plainText(getHelpArticle("shipping", "chargeable-weight-explained")!.sections);
    for (const t of Object.values(TIER_META)) {
      if (t.volumetricDivisor) expect(text).toContain(String(t.volumetricDivisor));
    }
  });

  it("looks up by category and slug only", () => {
    expect(getHelpArticle("tracking", "how-to-track-a-shipment")?.title).toBe("How to track a shipment");
    expect(getHelpArticle("payments", "how-to-track-a-shipment")).toBeUndefined();
    expect(articleHref({ category: "account", slug: "x" })).toBe("/support/account/x");
  });

  it("relates same-category articles first and never the article itself", () => {
    const a = getHelpArticle("customs", "customs-basics")!;
    const rel = relatedArticles(a, 4);
    expect(rel).not.toContain(a);
    expect(rel[0].category).toBe("customs");
    expect(rel.length).toBeLessThanOrEqual(4);
  });
});

describe("FAQs", () => {
  it("has 40+ valid, unique rows that keep the 8 featured home-page questions", () => {
    expect(faqs.length).toBeGreaterThanOrEqual(40);
    expect(new Set(faqs.map((f) => f.id)).size).toBe(faqs.length);
    expect(faqs.filter((f) => f.featured)).toHaveLength(8);
  });

  it("maps every seeded category to a known group", () => {
    for (const f of faqs) expect(faqGroupFor(f.category).key, f.id).not.toBe("other");
    expect(faqGroupFor("unknown").key).toBe("other");
  });

  it("groups in FAQ_GROUPS order and drops empty groups", () => {
    const groups = groupFaqs(faqs);
    const keys = groups.map((g) => g.group.key);
    expect(keys).toEqual(FAQ_GROUPS.map((g) => g.key).filter((k) => keys.includes(k)));
    expect(groups.reduce((n, g) => n + g.faqs.length, 0)).toBe(faqs.length);
    expect(groupFaqs([{ category: "mystery", sortOrder: 1 }])[0].group.key).toBe("other");
  });

  it("filters by every term across question, answer and group label", () => {
    expect(filterFaqs(faqs, "")).toHaveLength(faqs.length);
    const hits = filterFaqs(faqs, "volumetric divisor");
    expect(hits.map((f) => f.id)).toContain("pricing-volumetric");
    expect(filterFaqs(faqs, "zzzz-no-match")).toEqual([]);
  });
});

describe("help search index", () => {
  const index = buildHelpIndex(faqs);

  it("contains every article and every FAQ", () => {
    expect(index).toHaveLength(HELP_ARTICLES.length + faqs.length);
    expect(index.filter((e) => e.kind === "faq").every((e) => e.href.startsWith("/faq#faq-"))).toBe(true);
  });

  it("finds the right article for common questions", () => {
    expect(searchHelp(index, "volumetric")[0].href).toMatch(/chargeable-weight|faq#faq-pricing-volumetric/);
    expect(searchHelp(index, "customs hold").map((r) => r.href)).toContain("/support/customs/customs-hold");
    expect(searchHelp(index, "iphone push").length).toBeGreaterThan(0);
  });
});
