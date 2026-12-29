import { describe, expect, it } from "vitest";

import { SERVICE_PAGES } from "@/lib/marketing/site-map";

import { servicesPaths } from "./services";

describe("servicesPaths", () => {
  it("lists every service page plus /services, /ship and /pricing, without duplicates", () => {
    const paths = servicesPaths().map((p) => p.path);
    for (const s of SERVICE_PAGES) expect(paths).toContain(s.href);
    expect(paths).toEqual(expect.arrayContaining(["/services", "/ship", "/pricing"]));
    expect(new Set(paths).size).toBe(paths.length);
  });
});
