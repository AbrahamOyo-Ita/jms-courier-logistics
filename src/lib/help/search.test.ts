import { describe, expect, it } from "vitest";

import { normalise, queryTerms, scoreEntry, searchHelp, type HelpSearchEntry } from "./search";

const index: HelpSearchEntry[] = [
  {
    kind: "faq",
    title: "How do I track my parcel?",
    href: "/faq#track-parcel",
    category: "Tracking",
    excerpt: "Enter your tracking ID on the Track page.",
    keywords: [],
  },
  {
    kind: "article",
    title: "How to track a shipment",
    href: "/support/tracking/how-to-track",
    category: "Tracking",
    excerpt: "Find your JMS tracking ID and follow every milestone.",
    keywords: ["where is my parcel", "JMS-NG-GH"],
  },
  {
    kind: "article",
    title: "How chargeable weight is worked out",
    href: "/support/shipping/chargeable-weight",
    category: "Shipping",
    excerpt: "We charge on the higher of actual and volumetric weight.",
    keywords: ["volumetric", "dimensions", "price"],
  },
  {
    kind: "article",
    title: "Paying with your wallet",
    href: "/support/payments/wallet",
    category: "Payments",
    excerpt: "Top up once, pay for many shipments.",
    keywords: ["paystack", "top up"],
  },
];

describe("normalise / queryTerms", () => {
  it("lowercases, strips punctuation and accents, keeps dashes", () => {
    expect(normalise("  Où est  JMS-NG-GH-000125? ")).toBe("ou est jms-ng-gh-000125");
  });

  it("drops stop words but keeps them when nothing else is left", () => {
    expect(queryTerms("How do I track my parcel?")).toEqual(["track", "parcel"]);
    expect(queryTerms("how")).toEqual(["how"]);
    expect(queryTerms("track track")).toEqual(["track"]);
  });
});

describe("scoreEntry", () => {
  it("is 0 when any term is missing (AND semantics)", () => {
    expect(scoreEntry(index[2], "volumetric wallet")).toBe(0);
  });

  it("weighs title over excerpt", () => {
    const title = scoreEntry(index[3], "wallet");
    const excerptOnly = scoreEntry({ ...index[3], title: "Paying online", excerpt: "Use your wallet" }, "wallet");
    expect(title).toBeGreaterThan(excerptOnly);
  });

  it("matches word prefixes while the user is still typing", () => {
    expect(scoreEntry(index[2], "volum")).toBeGreaterThan(0);
  });

  it("matches keywords and tracking ID fragments", () => {
    expect(scoreEntry(index[1], "JMS-NG-GH")).toBeGreaterThan(0);
    expect(scoreEntry(index[3], "paystack")).toBeGreaterThan(0);
  });
});

describe("searchHelp", () => {
  it("returns nothing for an empty or blank query", () => {
    expect(searchHelp(index, "")).toEqual([]);
    expect(searchHelp(index, "   ?! ")).toEqual([]);
  });

  it("ranks the exact title phrase first", () => {
    const results = searchHelp(index, "track my parcel");
    expect(results[0].href).toBe("/faq#track-parcel");
    expect(results.map((r) => r.href)).toContain("/support/tracking/how-to-track");
  });

  it("puts title matches above excerpt-only matches", () => {
    const results = searchHelp(index, "weight");
    expect(results[0].href).toBe("/support/shipping/chargeable-weight");
  });

  it("prefers an article over a FAQ on an otherwise equal score", () => {
    const tie: HelpSearchEntry[] = [
      { ...index[3], kind: "faq", href: "/faq#a" },
      { ...index[3], kind: "article", href: "/support/payments/a" },
    ];
    expect(searchHelp(tie, "wallet")[0].kind).toBe("article");
  });

  it("respects the limit", () => {
    expect(searchHelp(index, "t", 2).length).toBeLessThanOrEqual(2);
    expect(searchHelp(index, "track", 1)).toHaveLength(1);
  });
});
