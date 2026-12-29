import { describe, expect, it } from "vitest";

import { businessLeadSchema, MONTHLY_VOLUME_LABELS, MONTHLY_VOLUMES } from "./schema";

const valid = {
  company: "  Adjoa Styles  ",
  name: "Adjoa Mensah",
  email: "Sales@AdjoaStyles.com ",
  monthlyVolume: "200_1000",
};

describe("businessLeadSchema", () => {
  it("accepts a minimal lead and normalises it", () => {
    const r = businessLeadSchema.parse(valid);
    expect(r.company).toBe("Adjoa Styles");
    expect(r.email).toBe("sales@adjoastyles.com");
    expect(r.phone).toBeUndefined();
    expect(r.lanes).toBeUndefined();
    expect(r.message).toBeUndefined();
  });

  it("normalises a local Nigerian phone number to E.164", () => {
    const r = businessLeadSchema.parse({ ...valid, phone: "0803 123 4567" });
    expect(r.phone).toBe("+2348031234567");
  });

  it("accepts an international number with a country code", () => {
    const r = businessLeadSchema.parse({ ...valid, phone: "+233 24 123 4567" });
    expect(r.phone).toBe("+233241234567");
  });

  it("rejects an invalid phone number", () => {
    const r = businessLeadSchema.safeParse({ ...valid, phone: "12345" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["phone"]);
  });

  it("treats blank optional fields as missing", () => {
    const r = businessLeadSchema.parse({ ...valid, phone: "  ", lanes: " ", message: "" });
    expect(r.phone).toBeUndefined();
    expect(r.lanes).toBeUndefined();
    expect(r.message).toBeUndefined();
  });

  it("requires company, name, email and volume", () => {
    const r = businessLeadSchema.safeParse({ company: "", name: "", email: "nope", monthlyVolume: "" });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["company", "name", "email", "monthlyVolume"]));
  });

  it("enforces the database length limits", () => {
    expect(businessLeadSchema.safeParse({ ...valid, company: "x".repeat(161) }).success).toBe(false);
    expect(businessLeadSchema.safeParse({ ...valid, name: "x".repeat(121) }).success).toBe(false);
    expect(businessLeadSchema.safeParse({ ...valid, message: "x".repeat(2001) }).success).toBe(false);
  });

  it("rejects submissions that fill the honeypot", () => {
    expect(businessLeadSchema.safeParse({ ...valid, website: "http://spam.example" }).success).toBe(false);
  });

  it("has a label for every volume band", () => {
    for (const v of MONTHLY_VOLUMES) expect(MONTHLY_VOLUME_LABELS[v]).toBeTruthy();
  });
});
