import { describe, expect, it } from "vitest";

import { arrivalWeek, dailyTrend } from "./dashboard-periods";

const now = new Date("2026-12-29T15:30:00Z");

describe("dailyTrend", () => {
  it("counts the last 28 days including today, and the 28 before them", () => {
    const t = dailyTrend(
      [
        "2026-12-29T00:00:00Z",
        "2026-12-29T14:00:00Z",
        "2026-12-02T00:00:00Z",
        "2026-12-01T23:59:59Z",
        "2026-11-04T00:00:00Z",
        "2026-11-03T23:59:59Z",
      ],
      now,
    );
    expect(t.points).toHaveLength(28);
    expect(t.points.at(-1)).toEqual({ label: "29 Dec", value: 2 });
    expect(t.points[0]).toEqual({ label: "2 Dec", value: 1 });
    expect(t.total).toBe(3);
    expect(t.previous).toBe(2);
  });

  it("is all zeros with no records", () => {
    const t = dailyTrend([], now);
    expect(t.total + t.previous).toBe(0);
  });
});

describe("arrivalWeek", () => {
  it("starts today, spans the year end and ignores later dates", () => {
    const w = arrivalWeek(["2026-12-29T23:00:00Z", "2027-01-01T08:00:00Z", "2027-01-05T00:00:00Z"], now);
    expect(w.map((d) => d.count)).toEqual([1, 0, 0, 1, 0, 0, 0]);
    expect(w[0]).toMatchObject({ iso: "2026-12-29", weekday: "Tue", day: 29, today: true });
    expect(w[3]).toMatchObject({ iso: "2027-01-01", day: 1 });
  });
});
