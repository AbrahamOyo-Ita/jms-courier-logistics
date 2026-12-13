import { describe, expect, it } from "vitest";

import { showPlaceholders, visibleRows } from "./visibility";

describe("showPlaceholders", () => {
  it("shows them in development and test", () => {
    expect(showPlaceholders({ NODE_ENV: "development" })).toBe(true);
    expect(showPlaceholders({ NODE_ENV: "test" })).toBe(true);
  });
  it("hides them in production unless explicitly enabled", () => {
    expect(showPlaceholders({ NODE_ENV: "production" })).toBe(false);
    expect(showPlaceholders({ NODE_ENV: "production", SHOW_PLACEHOLDER_CONTENT: "true" })).toBe(true);
  });
  it("can be forced off in development", () => {
    expect(showPlaceholders({ NODE_ENV: "development", SHOW_PLACEHOLDER_CONTENT: "false" })).toBe(false);
  });
});

describe("visibleRows", () => {
  const rows = [
    { id: "a", placeholder: false },
    { id: "b", placeholder: true },
  ];
  it("drops placeholder rows when not allowed", () => {
    expect(visibleRows(rows, false).map((r) => r.id)).toEqual(["a"]);
    expect(visibleRows(rows, true)).toHaveLength(2);
  });
});
