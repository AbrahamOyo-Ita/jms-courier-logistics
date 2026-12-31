import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import inBrowser from "@/content/browser-words.json";
import { STAND_IN_TEXTS } from "@/lib/content/public-text";
import { helpNames } from "@/lib/help/names";
import { countTexts, textPage, textPages, type TextPage } from "./page-catalog";
import { SEO_TITLE } from "./page-keys";
import { findItem, problemWith, sameEdges } from "./page-text-rules";
import { searchIssues } from "./search-check";

describe("page catalogue", () => {
  it("is up to date with the pages (run `pnpm content:scan` after changing wording)", () => {
    expect(() => execFileSync("node", ["scripts/scan-page-text.mjs", "--check"], { stdio: "pipe" })).not.toThrow();
  }, 30_000);

  it("lists everything interactive parts look up, and what help pages lend to other pages", () => {
    const all = new Set(textPages().flatMap((p) => p.sections.flatMap((x) => x.items.map((i) => i.text))));
    expect([...inBrowser, ...STAND_IN_TEXTS].filter((t) => !all.has(t))).toEqual([]);
    for (const [key, names] of helpNames())
      for (const n of names) expect(findItem(textPage(key)!, n), `${key}: ${n}`).toBeTruthy();
  });

  it("gives every page a name, wording and a key of its own", () => {
    const pages = textPages();
    expect(new Set(pages.map((p) => p.key)).size).toBe(pages.length);
    for (const p of pages) {
      expect(p.label, p.key).not.toBe(p.key);
      expect(countTexts(p), p.key).toBeGreaterThan(1);
    }
  });

  it("accepts every built-in text as it is, so nobody is told their own page is wrong", () => {
    for (const p of textPages())
      for (const s of p.sections)
        for (const i of s.items) expect(problemWith(i, i.text), `${p.key}: ${i.text}`).toBeNull();
  });
});

describe("rules for new wording", () => {
  const home = textPage("home")!;
  it("finds only wording that is on the page", () => {
    const text = home.sections[0]!.items[0]!.text;
    expect(findItem(home, text)?.text).toBe(text);
    expect(findItem(home, "Not on the page")).toBeNull();
    expect(findItem(home, SEO_TITLE)?.max).toBe(70);
    expect(findItem(textPage("site")!, SEO_TITLE)).toBeNull();
  });

  it("explains what is wrong", () => {
    const button = { text: "Get a quote", kind: "button", max: 48 } as const;
    expect(problemWith(button, "  ")).toMatch(/can't be empty/);
    expect(problemWith(button, "x".repeat(60))).toMatch(/too long: 60 of 48/);
    expect(problemWith({ text: "A {kg} kg box", kind: "heading", max: 110 }, "A box")).toMatch(/Keep \{kg\}/);
    expect(problemWith({ text: "/images/a.jpg", kind: "image", max: 300 }, "https://evil.test/a.jpg")).toMatch(
      /Upload/,
    );
  });

  it("keeps the space that joins a text to the link beside it", () => {
    expect(sameEdges("Claims follow our ", " Claims go by our")).toBe("Claims go by our ");
    expect(sameEdges("Old", "New ")).toBe("New");
  });
});

describe("Google check", () => {
  it("lists missing, long and repeated titles, and clears them once edited", () => {
    const page = (key: string, title: string, description: string): TextPage => ({
      key,
      label: key,
      group: "Company",
      path: `/${key}`,
      seo: { title, description },
      sections: [],
    });
    const good = "A clear description of this page that is long enough to be useful in Google.";
    const pages = [page("a", "Same", good), page("b", "Same", ""), page("c", "Fine", `${good} Really.`)];
    const found = searchIssues(pages, []);
    expect(found.map((f) => f.key)).toEqual(["a", "b"]);
    expect(found[1]!.issues.join()).toMatch(/No description/);
    expect(searchIssues(pages, [{ page: "b", original: SEO_TITLE, value: "Other" }]).map((f) => f.key)).toEqual(["b"]);
  });
});
