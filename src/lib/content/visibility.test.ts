import { describe, expect, it } from "vitest";

import { showPlaceholders, visibleRows, withLiveCount, withSampleFigures } from "./visibility";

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

describe("withLiveCount and withSampleFigures", () => {
  const stat = {
    id: "p",
    label: "Parcels delivered",
    sortOrder: 1,
    isActive: true,
    autoSource: "delivered_shipments" as const,
  };
  it("gives an unconfirmed figure its sample, keeps real ones and drops the rest", () => {
    const real = { ...stat, value: "25,000+", placeholder: false };
    expect(withSampleFigures([real])).toEqual([real]);
    expect(
      withSampleFigures([{ ...stat, id: "parcels-delivered", value: "[PLACEHOLDER]", placeholder: true }])[0]?.value,
    ).toBe("1,007");
    expect(withSampleFigures([{ ...stat, id: "on-time-rate", value: "[PLACEHOLDER]", placeholder: true }])).toEqual([]);
  });
  it("adds platform deliveries to JMS's figure and clears the placeholder", () => {
    expect(withLiveCount({ ...stat, value: "[PLACEHOLDER]", placeholder: true }, 0).placeholder).toBe(true);
    expect(withLiveCount({ ...stat, value: "[PLACEHOLDER]", placeholder: true }, 12)).toMatchObject({
      value: "12",
      placeholder: false,
    });
    expect(withLiveCount({ ...stat, value: "25,000+", placeholder: false }, 1234)).toMatchObject({
      value: "26,234+",
      placeholder: false,
    });
    expect(withLiveCount({ ...stat, value: "500", placeholder: false }, null).value).toBe("500");
    expect(withLiveCount({ ...stat, autoSource: null, value: "98%", placeholder: false }, 99).value).toBe("98%");
  });
});
