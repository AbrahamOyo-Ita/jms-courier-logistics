import { describe, expect, it } from "vitest";

import { editorialPaths } from "./editorial";

describe("editorialPaths", () => {
  it("lists the blog, every article and every legal page when placeholders are shown", () => {
    const paths = editorialPaths({ SHOW_PLACEHOLDER_CONTENT: "true" }).map((p) => p.path);
    expect(paths).toContain("/blog");
    expect(paths.filter((p) => p.startsWith("/blog/"))).toHaveLength(6);
    for (const slug of ["terms", "privacy", "prohibited-items", "claims-policy", "shipping-policy", "cookies"]) {
      expect(paths).toContain(`/legal/${slug}`);
    }
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("lists the published launch articles in production", () => {
    const paths = editorialPaths({ NODE_ENV: "production" }).map((p) => p.path);
    expect(paths.filter((p) => p.startsWith("/blog/"))).toHaveLength(6);
    expect(paths).toContain("/legal/terms");
  });
});
