import { describe, expect, it } from "vitest";

import { currentSection, MAIN_NAV } from "./site-map";

describe("the menu entry a page belongs to", () => {
  it.each([
    ["/", "/"],
    ["/ship", "/ship"],
    ["/track/JMS-NG-NG-000431", "/track"],
    ["/services/sea-cargo", "/services"],
    ["/business/developers", "/business"],
    ["/about", "/about"],
    ["/careers/some-role", "/about"],
    ["/network/offices/calabar", "/about"],
    ["/support/shipping/packing", "/support"],
    ["/dev/unknown", null],
  ])("%s is under %s", (path, entry) => expect(currentSection(path)).toBe(entry));

  it("has an About menu, and lists no page twice in one menu", () => {
    expect(MAIN_NAV.map((item) => item.label)).toContain("About");
    for (const item of MAIN_NAV)
      if (item.kind === "mega") expect(new Set(item.items.map((l) => l.href)).size).toBe(item.items.length);
  });
});
