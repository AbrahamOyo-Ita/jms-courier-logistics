import { describe, expect, it } from "vitest";

import { CONTACT_TOPICS, contactSchema, routeContactTopic } from "./schema";

const valid = {
  topic: "support",
  name: "Ada Okon",
  email: " Ada@Example.com ",
  message: "My parcel has not moved for two days.",
};

describe("contactSchema", () => {
  it("accepts a valid message and normalises email", () => {
    const r = contactSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.email).toBe("ada@example.com");
      expect(r.data.phone).toBeUndefined();
      expect(r.data.trackingId).toBeUndefined();
    }
  });

  it("normalises a tracking ID typed loosely", () => {
    const r = contactSchema.safeParse({ ...valid, trackingId: "jms ng gh 000125" });
    expect(r.success && r.data.trackingId).toBe("JMS-NG-GH-000125");
  });

  it("rejects an invalid tracking ID on the trackingId path", () => {
    const r = contactSchema.safeParse({ ...valid, trackingId: "ABC123" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["trackingId"]);
  });

  it("requires a topic from the list", () => {
    expect(contactSchema.safeParse({ ...valid, topic: "billing" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, topic: "" }).success).toBe(false);
  });

  it("enforces message length like the database", () => {
    expect(contactSchema.safeParse({ ...valid, message: "short" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, message: "x".repeat(5001) }).success).toBe(false);
  });

  it("validates the optional phone", () => {
    expect(contactSchema.safeParse({ ...valid, phone: "+234 904 605 8884" }).success).toBe(true);
    expect(contactSchema.safeParse({ ...valid, phone: "call me" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, phone: "  " }).success).toBe(true);
  });

  it("rejects a filled honeypot", () => {
    expect(contactSchema.safeParse({ ...valid, company: "bot" }).success).toBe(false);
  });
});

describe("routeContactTopic", () => {
  it("routes every topic to a team", () => {
    for (const t of CONTACT_TOPICS) expect(routeContactTopic(t)).toMatch(/\S/);
  });

  it("routes topics to the expected teams", () => {
    expect(routeContactTopic("sales")).toBe("Sales");
    expect(routeContactTopic("support")).toBe("Customer Support");
    expect(routeContactTopic("partnerships")).toBe("Partner Management");
    expect(routeContactTopic("media")).toBe("Communications");
    expect(routeContactTopic("other")).toBe("Customer Support");
  });
});
