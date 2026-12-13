import { describe, expect, it } from "vitest";

import {
  TRACKING_ID_PATTERN,
  extractTrackingId,
  formatTrackingId,
  normaliseTrackingId,
  parseTrackingId,
} from "./tracking-id";

describe("formatTrackingId", () => {
  it("formats international and domestic IDs per A5 rule 3", () => {
    expect(formatTrackingId("NG", "GH", 125)).toBe("JMS-NG-GH-000125");
    expect(formatTrackingId("ng", "ng", 431)).toBe("JMS-NG-NG-000431");
    expect(formatTrackingId("NG", "NG", 999_999)).toBe("JMS-NG-NG-999999");
  });
  it("rejects bad country codes and out-of-range sequences", () => {
    expect(() => formatTrackingId("NGA", "GH", 1)).toThrow();
    expect(() => formatTrackingId("NG", "G1", 1)).toThrow();
    expect(() => formatTrackingId("NG", "GH", 0)).toThrow();
    expect(() => formatTrackingId("NG", "GH", 1_000_000)).toThrow();
    expect(() => formatTrackingId("NG", "GH", 1.5)).toThrow();
  });
  it("matches the canonical pattern", () => {
    expect(TRACKING_ID_PATTERN.test(formatTrackingId("NG", "GH", 7))).toBe(true);
  });
});

describe("normaliseTrackingId", () => {
  it.each([
    ["jms-ng-gh-000125", "JMS-NG-GH-000125"],
    ["JMS NG GH 000125", "JMS-NG-GH-000125"],
    ["jmsnggh000125", "JMS-NG-GH-000125"],
    ["  JMS–NG–NG–000431 ", "JMS-NG-NG-000431"],
  ])("%s → %s", (input, out) => {
    expect(normaliseTrackingId(input)).toBe(out);
  });
  it.each(["", "JMS-NG-GH-12345", "ABC-NG-GH-000125", "JMS-NGA-GH-000125", "JMS-NG-GH-0001255"])(
    "rejects %s",
    (input) => {
      expect(normaliseTrackingId(input)).toBeNull();
    },
  );
});

describe("parseTrackingId", () => {
  it("detects international vs domestic", () => {
    expect(parseTrackingId("JMS-NG-GH-000125")).toEqual({
      origin: "NG",
      destination: "GH",
      sequence: 125,
      international: true,
    });
    expect(parseTrackingId("JMS-NG-NG-000431")?.international).toBe(false);
  });
});

describe("extractTrackingId", () => {
  it("finds an ID inside a URL or text", () => {
    expect(extractTrackingId("https://www.jmslogistics.com/track/JMS-NG-GH-000125?x=1")).toBe("JMS-NG-GH-000125");
    expect(extractTrackingId("my parcel jms-ng-ng-000431 thanks")).toBe("JMS-NG-NG-000431");
    expect(extractTrackingId("no id here")).toBeNull();
  });
});
