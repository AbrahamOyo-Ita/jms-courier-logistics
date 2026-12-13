import { describe, expect, it } from "vitest";

import { EXCEPTIONS, MILESTONES, STATUS_META, isMilestone, isShipmentStatus, milestonesFor } from "./statuses";

describe("statuses", () => {
  it("has the 8 milestones in order", () => {
    expect(MILESTONES).toEqual([
      "booked",
      "collected",
      "at_origin_hub",
      "export_cleared",
      "in_transit",
      "at_destination_hub",
      "out_for_delivery",
      "delivered",
    ]);
  });
  it("has metadata for every status", () => {
    for (const s of [...MILESTONES, ...EXCEPTIONS]) {
      expect(STATUS_META[s].label.length).toBeGreaterThan(0);
      expect(STATUS_META[s].kind).toBe(isMilestone(s) ? "milestone" : "exception");
    }
  });
  it("domestic shipments skip customs milestones", () => {
    expect(milestonesFor({ international: false })).not.toContain("export_cleared");
    expect(milestonesFor({ international: false })).toHaveLength(7);
    expect(milestonesFor({ international: true })).toHaveLength(8);
  });
  it("guards unknown strings", () => {
    expect(isShipmentStatus("delivered")).toBe(true);
    expect(isShipmentStatus("lost_in_space")).toBe(false);
  });
});
