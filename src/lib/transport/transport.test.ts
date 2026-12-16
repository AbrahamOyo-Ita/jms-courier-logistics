import { describe, expect, it } from "vitest";

import { cancellationFeeBps, describePolicy, priceBooking, refundFor, splitEarning } from "./fares";
import { distanceKm, etaMinutes, formatDuration } from "./geo";
import { aggregatePerformance } from "./ratings";
import { caseSchema, confirmBookingSchema, fareRuleSchema, transportRouteSchema } from "./schemas";
import { canMove, displayStatus, nextStatuses, primaryNext, progressIndex, TRIP_PHASES } from "./trip-status";

const rule = {
  adultFareMinor: 2_000_000,
  childFareBps: 5000,
  infantFareMinor: 0,
  freeLuggageKg: 20,
  excessLuggagePerKgMinor: 50_000,
};
const policy = [
  { min_hours: 24, fee_bps: 1000 },
  { min_hours: 2, fee_bps: 5000 },
];

describe("trip status machine", () => {
  it("moves forward one phase at a time", () => {
    expect(canMove("scheduled", "boarding")).toBe(true);
    expect(canMove("scheduled", "departed")).toBe(false);
    expect(canMove("departed", "cancelled")).toBe(false);
    expect(canMove("arrived", "delayed")).toBe(false);
    expect(nextStatuses("completed")).toEqual([]);
    expect(nextStatuses("cancelled")).toEqual([]);
  });
  it("offers one primary action per phase", () => {
    expect(TRIP_PHASES.map(primaryNext)).toEqual([
      "boarding",
      "boarding_completed",
      "departed",
      "in_transit",
      "arrived",
      "completed",
      null,
      null,
    ]);
  });
  it("shows a delay until the trip arrives", () => {
    expect(displayStatus("boarding", true)).toBe("delayed");
    expect(displayStatus("arrived", true)).toBe("arrived");
    expect(displayStatus("in_transit", false)).toBe("in_transit");
    expect(progressIndex("cancelled")).toBe(-1);
    expect(progressIndex("departed")).toBe(3);
  });
});

describe("fares", () => {
  it("prices adults, children and infants with free luggage per paying passenger", () => {
    expect(priceBooking(rule, ["adult", "child", "infant"], 0)).toMatchObject({
      fareMinor: 3_000_000,
      luggageFeeMinor: 0,
      freeLuggageKg: 40,
    });
    expect(priceBooking(rule, ["adult", "adult"], 45_500)).toMatchObject({
      luggageFeeMinor: 300_000,
      totalMinor: 4_300_000,
      excessKg: 6,
    });
    expect(priceBooking(rule, ["infant"], 1000).luggageFeeMinor).toBe(50_000);
  });
  it("applies the cancellation tier by hours left, and none after the last tier", () => {
    expect(cancellationFeeBps(policy, 48)).toBe(1000);
    expect(cancellationFeeBps(policy, 24)).toBe(1000);
    expect(cancellationFeeBps(policy, 5)).toBe(5000);
    expect(cancellationFeeBps(policy, 1)).toBeNull();
    expect(refundFor(2_000_000, policy, 30)).toEqual({ feeMinor: 200_000, refundMinor: 1_800_000, feeBps: 1000 });
    expect(refundFor(2_000_000, [], 30)).toBeNull();
  });
  it("describes the policy in plain words", () => {
    expect(describePolicy(policy)).toEqual([
      "24+ hours before departure: 10% fee",
      "2+ hours before departure: 50% fee",
      "Less than 2 hours before departure: no refund",
    ]);
  });
  it("splits earnings without losing a kobo", () => {
    const s = splitEarning(2_300_001, 1000);
    expect(s.commissionMinor + s.netMinor).toBe(2_300_001);
  });
});

describe("geo", () => {
  it("measures Calabar to Lagos at roughly 550 km", () => {
    const d = distanceKm({ lat: 4.9757, lng: 8.3417 }, { lat: 6.5244, lng: 3.3792 });
    expect(d).toBeGreaterThan(540);
    expect(d).toBeLessThan(580);
    expect(etaMinutes(60, 0)).toBe(60);
    expect(etaMinutes(30, 90)).toBe(20);
    expect(formatDuration(605)).toBe("10h 5m");
    expect(formatDuration(45)).toBe("45m");
  });
});

describe("driver performance", () => {
  it("averages ratings, measures on-time departures and flags incidents", () => {
    const r = { professionalism: 4, punctuality: 3, safety: 5, cleanliness: 4, service: 4, overall: 4 };
    const p = aggregatePerformance({
      ratings: [r, { ...r, overall: 2 }],
      trips: [
        { departureAt: "2026-12-20T08:00:00Z", departedAt: "2026-12-20T08:10:00Z" },
        { departureAt: "2026-12-21T08:00:00Z", departedAt: "2026-12-21T09:00:00Z" },
        { departureAt: "2026-12-22T08:00:00Z", departedAt: null },
      ],
      cases: [{ kind: "complaint" }],
    });
    expect(p.averages.overall).toBe(3);
    expect(p.onTimeDepartureRate).toBe(50);
    expect(p.flagged).toBe(true);
    expect(aggregatePerformance({ ratings: [], trips: [], cases: [] }).flagged).toBe(false);
  });
});

describe("schemas", () => {
  it("requires terms, a key and a passenger per seat", () => {
    const base = {
      holdId: "6f1f7f8e-3c1a-4f4e-9f6a-1b2c3d4e5f60",
      passengers: [
        { seat: "1A", name: "Ada Obi", type: "adult", emergencyName: "Kin Obi", emergencyPhone: "+2348011111111" },
      ],
      idempotencyKey: "abcd-1234",
    };
    expect(confirmBookingSchema.safeParse(base).success).toBe(false);
    expect(confirmBookingSchema.safeParse({ ...base, termsAccepted: true }).success).toBe(true);
  });
  it("keeps complaint and incident categories apart", () => {
    const c = { bookingId: "6f1f7f8e-3c1a-4f4e-9f6a-1b2c3d4e5f60", description: "The driver was speeding all the way" };
    expect(caseSchema.safeParse({ ...c, kind: "safety_incident", category: "reckless_driving" }).success).toBe(true);
    expect(caseSchema.safeParse({ ...c, kind: "complaint", category: "reckless_driving" }).success).toBe(false);
  });
  it("rejects a route to the same terminal and fares out of range", () => {
    const t = "6f1f7f8e-3c1a-4f4e-9f6a-1b2c3d4e5f60";
    expect(
      transportRouteSchema.safeParse({
        serviceId: "road_ng",
        originTerminalId: t,
        destinationTerminalId: t,
        durationMinutes: 60,
      }).success,
    ).toBe(false);
    expect(
      fareRuleSchema.safeParse({
        routeId: t,
        operatorId: t,
        currency: "NGN",
        adultFareMinor: 100,
        childFareBps: 20000,
        infantFareMinor: 0,
        freeLuggageKg: 10,
        excessLuggagePerKgMinor: 0,
        commissionBps: 1000,
        confirmed: true,
      }).success,
    ).toBe(false);
  });
});

describe("forwardPath", () => {
  it("fills in skipped phases for status feeds", async () => {
    const { forwardPath } = await import("./trip-status");
    expect(forwardPath("scheduled", "in_transit")).toEqual([
      "boarding",
      "boarding_completed",
      "departed",
      "in_transit",
    ]);
    expect(forwardPath("arrived", "departed")).toBeNull();
    expect(forwardPath("departed", "cancelled")).toBeNull();
    expect(forwardPath("boarding", "cancelled")).toEqual(["cancelled"]);
    expect(forwardPath("arrived", "arrived")).toEqual([]);
  });
});

describe("driver offline boarding", () => {
  it("reads ticket references from QR text and checks the cached manifest", async () => {
    const { checkOffline, ticketRefFromScan } = await import("./driver-outbox");
    expect(ticketRefFromScan("jmt-rd-ng-000125-2")).toBe("JMT-RD-NG-000125-2");
    expect(ticketRefFromScan("https://www.jmslogistics.com/t/JMT-SE-NG-000001-10")).toBe("JMT-SE-NG-000001-10");
    expect(ticketRefFromScan("JMS-NG-NG-000431")).toBeNull();
    const manifest = [
      { reference: "JMT-RD-NG-000125-1", seat: "1A", name: "Ada", status: "valid" },
      { reference: "JMT-RD-NG-000125-2", seat: "1B", name: "Obi", status: "boarded" },
    ];
    expect(checkOffline(manifest, "jmt-rd-ng-000125-1").result).toBe("boarded_offline");
    expect(checkOffline(manifest, "JMT-RD-NG-000125-2").result).toBe("already_boarded");
    expect(checkOffline(manifest, "JMT-RD-NG-000999-1").result).toBe("not_on_manifest");
  });
});

describe("service charges and the luggage ceiling", () => {
  it("prices charges per booking or passenger and flags cargo-sized luggage", async () => {
    const { priceBooking } = await import("./fares");
    const rule = {
      adultFareMinor: 1_000_000,
      childFareBps: 5000,
      infantFareMinor: 0,
      freeLuggageKg: 20,
      excessLuggagePerKgMinor: 10_000,
      maxLuggageKgPerPassenger: 30,
    };
    const charges = [
      {
        id: "a",
        label: "Booking fee",
        flat_minor: 50_000,
        percent_bps: 0,
        per: "passenger" as const,
        refundable: false,
      },
      { id: "b", label: "Card", flat_minor: 0, percent_bps: 150, per: "booking" as const, refundable: true },
    ];
    const p = priceBooking(rule, ["adult", "child"], 50_000, charges);
    // Fare 1.5m; charges 2 × 50k + 1.5% of 1.5m = 122.5k; luggage 10 kg extra.
    expect([p.fareMinor, p.serviceChargeMinor, p.luggageFeeMinor, p.totalMinor]).toEqual([
      1_500_000, 122_500, 100_000, 1_722_500,
    ]);
    expect(p.luggageOverLimit).toBe(false);
    expect(priceBooking(rule, ["adult"], 31_000).luggageOverLimit).toBe(true);
  });
});
