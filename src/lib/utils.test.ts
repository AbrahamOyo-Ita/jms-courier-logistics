import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  it("keeps custom font sizes next to text colours", () => {
    expect(cn("text-display", "text-white")).toBe("text-display text-white");
    expect(cn("text-hero text-foreground")).toBe("text-hero text-foreground");
    expect(cn("text-title", "text-statement")).toBe("text-statement");
  });
  it("still resolves real conflicts", () => {
    expect(cn("text-white", "text-slate-900")).toBe("text-slate-900");
    expect(cn("shadow-soft", "shadow-lift")).toBe("shadow-lift");
    expect(cn("px-2", "px-4")).toBe("px-4");
  });
});
