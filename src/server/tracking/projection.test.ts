import { describe, expect, it } from "vitest";

import { toPublicTracking } from "./projection";

const row = {
  tracking_id: "JMS-NG-GH-000125",
  status: "in_transit",
  origin_city: "Lagos",
  origin_country: "NG",
  destination_city: "Accra",
  destination_country: "GH",
  eta: "2026-12-18",
  events: [
    { status: "collected", city: "Lagos", country: "NG", occurred_at: "2026-12-14T09:00:00Z" },
    { status: "booked", city: "Lagos", country: "NG", occurred_at: "2026-12-13T09:00:00Z" },
    { status: "in_transit", city: null, country: null, occurred_at: "2026-12-15T09:00:00Z", note: null },
  ],
};

describe("toPublicTracking", () => {
  it("maps a row and sorts events oldest first", () => {
    const t = toPublicTracking(row, "JMS-NG-GH-000125");
    expect(t).not.toBeNull();
    expect(t!.international).toBe(true);
    expect(t!.events.map((e) => e.status)).toEqual(["booked", "collected", "in_transit"]);
    expect(t!.lastEvent?.status).toBe("in_transit");
    expect(t!.eta).toBe("2026-12-18");
  });

  it("drops private fields even if the RPC returns them", () => {
    const t = toPublicTracking({ ...row, receiver_phone: "+2340000000", address: "x" }, "JMS-NG-GH-000125");
    expect(JSON.stringify(t)).not.toContain("+2340000000");
  });

  it("returns null for a mismatched ID", () => {
    expect(toPublicTracking(row, "JMS-NG-GH-000126")).toBeNull();
  });

  it("returns null for an unknown status or malformed row", () => {
    expect(toPublicTracking({ ...row, status: "teleported" }, row.tracking_id)).toBeNull();
    expect(toPublicTracking(null, row.tracking_id)).toBeNull();
    expect(toPublicTracking({ tracking_id: row.tracking_id }, row.tracking_id)).toBeNull();
  });

  it("treats a bad ETA as no estimate and handles no events", () => {
    const t = toPublicTracking(
      { ...row, eta: "soon", events: [], origin_country: "NG", destination_country: "NG" },
      row.tracking_id,
    );
    expect(t!.eta).toBeNull();
    expect(t!.lastEvent).toBeNull();
    expect(t!.international).toBe(false);
  });
});
