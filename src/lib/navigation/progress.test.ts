import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { opensAnotherPage, pageArrived, pageRequested, PROGRESS_ID } from "./progress";

const from = "https://jms.test/services?tab=air#faq";

describe("opensAnotherPage", () => {
  it.each([
    ["/pricing", true],
    ["/services", true],
    ["/services?tab=sea", true],
    ["https://jms.test/", true],
    ["#overview", false],
    ["/services?tab=air#overview", false],
    ["https://elsewhere.test/services", false],
  ])("%s → %s", (href, expected) => expect(opensAnotherPage(href, from)).toBe(expected));
});

describe("the line at the top", () => {
  const line = () => document.getElementById(PROGRESS_ID)!;
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `<div id="${PROGRESS_ID}"></div>`;
  });
  afterEach(() => {
    pageArrived();
    vi.useRealTimers();
  });

  it("shows until the page arrives", () => {
    pageRequested("/pricing");
    expect(line().dataset.busy).toBe("");
    pageArrived();
    expect(line().dataset.busy).toBeUndefined();
  });

  it("stays away for a place on the same page", () => {
    pageRequested("#faq");
    expect(line().dataset.busy).toBeUndefined();
  });

  it("goes away by itself when no page ever arrives", () => {
    pageRequested("/pricing");
    vi.advanceTimersByTime(60_000);
    expect(line().dataset.busy).toBeUndefined();
  });
});
