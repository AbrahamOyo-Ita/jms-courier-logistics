import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  clampIso,
  dayPart,
  formatTime,
  fromLagosInput,
  isHhMm,
  isIsoDate,
  monthGrid,
  timeSlots,
  todayIso,
  toLagosInput,
  weekdayMon0,
} from "./calendar";

describe("dates", () => {
  it("validates ISO dates including leap years", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2027-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("26-1-1")).toBe(false);
  });
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("adds months, clamping the day", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
  });
  it("weeks start on Monday", () => {
    expect(weekdayMon0("2026-12-14")).toBe(0); // Monday
    expect(weekdayMon0("2026-12-13")).toBe(6); // Sunday
  });
  it("month grid is always 6 Monday-first weeks containing the whole month", () => {
    const g = monthGrid(2026, 1); // Feb 2026
    expect(g).toHaveLength(6);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(weekdayMon0(g[0]![0]!.iso)).toBe(0);
    const inMonth = g.flat().filter((d) => d.inMonth);
    expect(inMonth).toHaveLength(28);
    expect(inMonth[0]!.iso).toBe("2026-02-01");
  });
  it("clamps to a range", () => {
    expect(clampIso("2026-01-01", "2026-02-01")).toBe("2026-02-01");
    expect(clampIso("2026-05-01", undefined, "2026-04-30")).toBe("2026-04-30");
  });
  it("today follows Lagos time, not UTC", () => {
    // 23:30 UTC on 13 Dec is 00:30 WAT on 14 Dec.
    expect(todayIso("Africa/Lagos", new Date("2026-12-13T23:30:00Z"))).toBe("2026-12-14");
  });
});

describe("times", () => {
  it("builds slots inclusive of the end", () => {
    expect(timeSlots("08:00", "09:00", 30)).toEqual(["08:00", "08:30", "09:00"]);
  });
  it("formats on a 12-hour clock", () => {
    expect(formatTime("00:15")).toBe("12:15 am");
    expect(formatTime("12:00")).toBe("12:00 pm");
    expect(formatTime("14:30")).toBe("2:30 pm");
  });
  it("validates and groups", () => {
    expect(isHhMm("24:00")).toBe(false);
    expect(isHhMm("09:05")).toBe(true);
    expect(dayPart("11:59")).toBe("Morning");
    expect(dayPart("12:00")).toBe("Afternoon");
    expect(dayPart("17:00")).toBe("Evening");
  });
});

describe("Lagos date-and-time fields", () => {
  it("shows and reads the same instant, whatever zone the computer is in", () => {
    expect(toLagosInput("2026-12-29T13:30:00Z")).toBe("2026-12-29T14:30");
    expect(fromLagosInput("2026-12-29T14:30")).toBe("2026-12-29T13:30:00.000Z");
  });
  it("refuses anything that is not a real date and time", () => {
    for (const bad of ["", "2026-12-29", "2026-02-31T10:00", "2026-12-29T25:00", "soon"]) expect(fromLagosInput(bad)).toBeNull();
    expect(toLagosInput("nonsense")).toBe("");
  });
});
