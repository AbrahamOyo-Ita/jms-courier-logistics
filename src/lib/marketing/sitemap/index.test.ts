import { describe, expect, it } from "vitest";

import { marketingPaths } from "./index";

describe("marketingPaths", () => {
  const paths = marketingPaths({ SHOW_PLACEHOLDER_CONTENT: "true" }).map((e) => e.path);

  it("lists every top-level marketing page from A8", () => {
    for (const p of [
      "/",
      "/about",
      "/services",
      "/ship",
      "/track",
      "/business",
      "/business/developers",
      "/network",
      "/pricing",
      "/partners",
      "/partners/riders",
      "/partners/couriers",
      "/support",
      "/faq",
      "/contact",
      "/blog",
      "/careers",
      "/legal/terms",
      "/legal/privacy",
      "/legal/prohibited-items",
      "/legal/claims-policy",
      "/legal/shipping-policy",
      "/legal/cookies",
    ])
      expect(paths).toContain(p);
  });

  it("lists all seven shipping service pages plus passenger transport", () => {
    expect(paths.filter((p) => p.startsWith("/services/"))).toHaveLength(8);
    expect(paths).toContain("/services/passenger-transport");
  });

  it("has no duplicates and only site-relative paths", () => {
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(p).toMatch(/^\/(?!\/)/);
  });

  it("never lists private tracking results", () => {
    expect(paths.some((p) => /^\/track\/./.test(p))).toBe(false);
  });

  it("includes the published blog articles in production", () => {
    const prod = marketingPaths({ NODE_ENV: "production" }).map((e) => e.path);
    expect(prod.some((p) => p.startsWith("/blog/"))).toBe(true);
  });
});
