import { describe, expect, it } from "vitest";

import { allowedActions, nextStatus, reviewSchema, reviewerMayAct } from "./transitions";

const id = "4b6f8a52-2a3c-4f3e-9a1b-6c3d2e1f0a9b";

describe("approval transitions", () => {
  it("follows the allowed edges", () => {
    expect(allowedActions("submitted")).toEqual(["approve", "reject"]);
    expect(allowedActions("approved")).toEqual(["suspend"]);
    expect(allowedActions("suspended")).toEqual(["approve"]);
    expect(allowedActions("rejected")).toEqual([]);
    expect(allowedActions("draft")).toEqual([]);
  });
  it("computes the next status or refuses", () => {
    expect(nextStatus("submitted", "approve")).toBe("approved");
    expect(nextStatus("submitted", "reject")).toBe("rejected");
    expect(nextStatus("approved", "suspend")).toBe("suspended");
    expect(nextStatus("suspended", "approve")).toBe("approved");
    expect(nextStatus("approved", "approve")).toBeNull();
    expect(nextStatus("rejected", "approve")).toBeNull();
    expect(nextStatus("draft", "approve")).toBeNull();
    expect(nextStatus("submitted", "suspend")).toBeNull();
  });
});

describe("reviewSchema", () => {
  it("requires a note to reject or suspend", () => {
    expect(reviewSchema.safeParse({ kind: "rider", id, action: "reject" }).success).toBe(false);
    expect(reviewSchema.safeParse({ kind: "rider", id, action: "suspend", note: "  " }).success).toBe(false);
    expect(reviewSchema.safeParse({ kind: "company", id, action: "reject", note: "Licence expired" }).success).toBe(
      true,
    );
  });
  it("approves without a note and validates kind and id", () => {
    expect(reviewSchema.parse({ kind: "business", id, action: "approve", note: "" }).note).toBeNull();
    expect(reviewSchema.safeParse({ kind: "staff", id, action: "approve" }).success).toBe(false);
    expect(reviewSchema.safeParse({ kind: "rider", id: "1", action: "approve" }).success).toBe(false);
  });
});

describe("reviewerMayAct", () => {
  it("scopes country admins to their country", () => {
    expect(reviewerMayAct([{ role: "country_admin", country_code: "NG" }], "NG")).toBe(true);
    expect(reviewerMayAct([{ role: "country_admin", country_code: "NG" }], "GH")).toBe(false);
    expect(reviewerMayAct([{ role: "country_admin", country_code: "NG" }], null)).toBe(false);
  });
  it("lets super admins and unscoped partner managers review anywhere", () => {
    expect(reviewerMayAct([{ role: "super_admin", country_code: null }], "GH")).toBe(true);
    expect(reviewerMayAct([{ role: "partner_manager", country_code: null }], null)).toBe(true);
    expect(reviewerMayAct([{ role: "partner_manager", country_code: "GH" }], "NG")).toBe(false);
  });
  it("refuses other roles", () => {
    expect(reviewerMayAct([{ role: "support_agent", country_code: null }], "NG")).toBe(false);
    expect(reviewerMayAct([], "NG")).toBe(false);
  });
});
