import { describe, expect, it } from "vitest";
import { exportPeriod, majorToMinor, parseCsv, parseProviderExport, reconcile, type JmsRecord } from "./reconcile";

const ref = (n: number, adj = false) => `JMS${adj ? "ADJ" : ""}-${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, commas, CRLF and a BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n')).toEqual([["a", "b"], ["x, y", 'say "hi"']]);
  });
});

describe("majorToMinor", () => {
  it("parses major units exactly without floats", () => {
    expect(majorToMinor("2,500.00")).toBe(250000);
    expect(majorToMinor("0.1")).toBe(10);
    expect(majorToMinor("19.99")).toBe(1999);
    expect(majorToMinor("NGN 1,000")).toBe(100000);
    expect(majorToMinor("1.005")).toBeNull();
    expect(majorToMinor("abc")).toBeNull();
  });
});

describe("parseProviderExport", () => {
  it("maps Paystack and Flutterwave style headers", () => {
    const paystack = parseProviderExport(`Reference,Amount,Currency,Status,Transaction Date\n${ref(1)},"2,500.00",NGN,success,2026-12-01T10:00:00Z`);
    expect(paystack.rows[0]).toMatchObject({ reference: ref(1), amountMinor: 250000, currency: "NGN", status: "success" });
    const flw = parseProviderExport(`tx_ref,charged amount,currency,status\n${ref(2)},120.5,ghs,successful`);
    expect(flw.rows[0]).toMatchObject({ amountMinor: 12050, currency: "GHS", status: "success" });
  });
  it("reports missing columns and unreadable lines", () => {
    expect(parseProviderExport("Reference,Amount\nx,1").errors[0]).toMatch(/currency, status/);
    expect(parseProviderExport(`Reference,Amount,Currency,Status\n${ref(1)},??,NGN,success`).errors[0]).toMatch(/Line 2/);
  });
});

describe("reconcile", () => {
  const jms: JmsRecord[] = [
    { reference: ref(1), amountMinor: 250000, currency: "NGN", state: "paid", createdAt: "" },
    { reference: ref(2), amountMinor: 100000, currency: "NGN", state: "paid", createdAt: "" },
    { reference: ref(3), amountMinor: 50000, currency: "NGN", state: "open", createdAt: "" },
    { reference: ref(4), amountMinor: 70000, currency: "NGN", state: "paid", createdAt: "" },
    { reference: ref(6, true), amountMinor: 20000, currency: "NGN", state: "paid", createdAt: "" },
    { reference: ref(7), amountMinor: 9000, currency: "GHS", state: "paid", createdAt: "" },
  ];
  const csv = [
    "Reference,Amount,Currency,Status",
    `${ref(1)},2500,NGN,success`, // matched
    `${ref(2)},999,NGN,success`, // amount mismatch
    `${ref(3)},500,NGN,success`, // paid but JMS still open
    `${ref(4)},700,NGN,failed`, // JMS paid, provider failed
    `${ref(5)},10,NGN,success`, // unknown to JMS
    `${ref(6, true)},200,NGN,success`, // balance charge matched
    `OTHER-BUSINESS-1,10,NGN,success`, // ignored
    `${ref(7)},90,NGN,success`, // currency mismatch
  ].join("\n");

  it("classifies every row and finds JMS records absent from the export", () => {
    const result = reconcile(parseProviderExport(csv).rows, [
      ...jms,
      { reference: ref(8), amountMinor: 1000, currency: "NGN", state: "paid", createdAt: "" },
    ]);
    expect(result.matched).toBe(2);
    expect(result.ignored).toBe(1);
    expect(result.issues.map((i) => [i.kind, i.reference])).toEqual([
      ["amount_mismatch", ref(2)],
      ["paid_not_recorded", ref(3)],
      ["recorded_not_paid", ref(4)],
      ["missing_in_jms", ref(5)],
      ["currency_mismatch", ref(7)],
      ["missing_in_export", ref(8)],
    ]);
    expect(result.totals.NGN!.providerMinor).toBe(250000 + 99900 + 50000 + 1000 + 20000 + 9000);
  });

  it("reads the export period from its dates", () => {
    const { rows } = parseProviderExport(`Reference,Amount,Currency,Status,Date\n${ref(1)},1,NGN,success,2026-12-02\n${ref(2)},1,NGN,success,2026-12-01`);
    expect(exportPeriod(rows)).toEqual({ from: "2026-12-01T00:00:00.000Z", to: "2026-12-02T00:00:00.000Z" });
  });
});
