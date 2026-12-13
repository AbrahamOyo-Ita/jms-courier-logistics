import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { EXCEPTIONS, MILESTONES } from "@/lib/tracking/statuses";
import { STATUS_STYLE, StatusPill } from "./status-pill";

describe("StatusPill", () => {
  it("has a style for every status", () => {
    for (const s of [...MILESTONES, ...EXCEPTIONS]) expect(STATUS_STYLE[s]).toBeDefined();
  });
  it("milestones each get a distinct colour", () => {
    const classes = MILESTONES.map((m) => STATUS_STYLE[m].className);
    expect(new Set(classes).size).toBe(MILESTONES.length);
  });
  it("renders the human label", () => {
    render(<StatusPill status="out_for_delivery" />);
    expect(screen.getByText("Out for delivery")).toBeInTheDocument();
  });
});
