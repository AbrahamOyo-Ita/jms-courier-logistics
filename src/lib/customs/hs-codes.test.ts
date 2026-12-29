import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import list from "./hs-codes.json";
import { searchHsCodes } from "./hs";
import { declaredTotalMinor, dutiesDisclosure, needsSenderKyc } from "./compliance";
import { buyShipFee, nextBuyShipStatus } from "@/lib/buyship/schema";
import { whatsappHref } from "@/lib/contact/whatsapp";

describe("HS code seed", () => {
  it("matches the generated migration", () => {
    const sql = readFileSync("supabase/migrations/20261221010000_hs_codes_seed.sql", "utf8");
    for (const h of list) expect(sql).toContain(`('${h.code}', '${h.description.replaceAll("'", "''")}'`);
    expect(sql.match(/^\s+\('\d{4}\.\d{2}'/gm)?.length).toBe(list.length);
  });
  it("has unique six-digit codes", () => {
    expect(new Set(list.map((h) => h.code)).size).toBe(list.length);
    for (const h of list) expect(h.code).toMatch(/^\d{4}\.\d{2}$/);
  });
});

describe("searchHsCodes", () => {
  it("finds common goods by plain words", () => {
    expect(searchHsCodes(list, "iPhone smartphone")[0]?.code).toBe("8517.13");
    expect(searchHsCodes(list, "human hair wig")[0]?.code).toBe("6704.20");
    expect(searchHsCodes(list, "sneakers")[0]?.code).toBe("6404.11");
    expect(searchHsCodes(list, "garri")[0]?.code).toBe("1106.20");
  });
  it("matches a code prefix and ignores noise", () => {
    expect(searchHsCodes(list, "8471").every((h) => h.code.startsWith("8471"))).toBe(true);
    expect(searchHsCodes(list, "x")).toEqual([]);
    expect(searchHsCodes(list, "zzzz qqqq")).toEqual([]);
  });
});

describe("international compliance", () => {
  it("adds item lines across identical parcels", () => {
    expect(declaredTotalMinor([{ quantity: 2, items: [{ declaredValueMinor: 1000 }, { declaredValueMinor: 500 }] }])).toBe(3000);
  });
  it("asks only personal international senders above the threshold", () => {
    const base = { international: true, forBusiness: false, declaredMinor: 2000, thresholdMinor: 1000, status: "none" as const };
    expect(needsSenderKyc(base)).toBe(true);
    expect(needsSenderKyc({ ...base, status: "approved" })).toBe(false);
    expect(needsSenderKyc({ ...base, forBusiness: true })).toBe(false);
    expect(needsSenderKyc({ ...base, international: false })).toBe(false);
    expect(needsSenderKyc({ ...base, declaredMinor: 1000 })).toBe(false);
  });
  it("says who pays, or that it is unconfirmed", () => {
    expect(dutiesDisclosure("receiver").points.join(" ")).toMatch(/receiver pays/);
    expect(dutiesDisclosure(null).points.join(" ")).toMatch(/being confirmed/);
  });
});

describe("Buy & Ship helpers", () => {
  it("applies the minimum and the percentage like the database", () => {
    const rule = { percentBps: 1000, minFeeMinor: 500000, flatFeeMinor: 0 };
    expect(buyShipFee(rule, 6000000)).toBe(600000);
    expect(buyShipFee(rule, 100000)).toBe(500000);
    expect(buyShipFee({ ...rule, flatFeeMinor: 100 }, 6000000)).toBe(600100);
  });
  it("moves one step at a time", () => {
    expect(nextBuyShipStatus("paid")).toBe("purchased");
    expect(nextBuyShipStatus("shipped")).toBe("delivered");
    expect(nextBuyShipStatus("quoted")).toBeNull();
  });
  it("builds a WhatsApp link only for a real number", () => {
    expect(whatsappHref("Hi", "+234 904 605 8884")).toBe("https://wa.me/2349046058884?text=Hi");
    expect(whatsappHref("Hi", "[PLACEHOLDER]")).toBeNull();
  });
});
