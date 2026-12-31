import { describe, expect, it } from "vitest";

import registry from "@/content/placeholder-registry.json";
import { publicText } from "./public-text";

describe("public text for unconfirmed facts", () => {
  it("never shows a tag, a figure or a currency to visitors", () => {
    for (const { token } of registry) {
      const text = publicText(token);
      if (text !== null) expect(text, token).not.toMatch(/PLACEHOLDER|\d|₦|%|\[/);
    }
  });

  it("fills the gaps that would look broken and leaves notes out", () => {
    expect(publicText("[PLACEHOLDER: opening hours]")).toBe("Message us before you visit");
    expect(publicText("[PLACEHOLDER: insurance rate and minimum premium]")).toBe("Shown before you pay");
    expect(publicText("[PLACEHOLDER: office photos]")).toBeNull();
    expect(publicText("[PLACEHOLDER: legal review required]")).toBeNull();
  });
});
