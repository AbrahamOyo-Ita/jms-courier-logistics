import { describe, expect, it } from "vitest";

import { HELP_ARTICLES } from "@/lib/help/articles";
import { helpPaths } from "./help";

describe("helpPaths", () => {
  it("lists the help centre, every category and article, FAQ and careers", () => {
    const paths = helpPaths([]).map((p) => p.path);
    expect(paths).toContain("/support");
    expect(paths).toContain("/support/riders-and-partners");
    expect(paths).toContain("/faq");
    expect(paths).toContain("/careers");
    for (const a of HELP_ARTICLES) expect(paths).toContain(`/support/${a.category}/${a.slug}`);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("includes real active roles and never placeholder roles", () => {
    const paths = helpPaths([
      { slug: "real", placeholder: false, isActive: true, postedAt: "2026-12-30" },
      { slug: "sample", placeholder: true, isActive: true, postedAt: "2026-12-30" },
      { slug: "closed", placeholder: false, isActive: false, postedAt: "2026-12-30" },
    ]).map((p) => p.path);
    expect(paths).toContain("/careers/real");
    expect(paths).not.toContain("/careers/sample");
    expect(paths).not.toContain("/careers/closed");
  });
});
