import { describe, expect, it } from "vitest";
import { applyMapping, autoMap, BULK_COLUMNS, parseCsvText, rowToBooking, templateCsv, validateBulkRow, type BulkRow } from "./template";

const good: BulkRow = Object.fromEntries(BULK_COLUMNS.map((c) => [c.key, c.example])) as BulkRow;

describe("bulk template", () => {
  it("round-trips the template through the parser and auto-mapping", () => {
    const [headers, example] = parseCsvText(templateCsv());
    const mapping = autoMap(headers!);
    expect(mapping).toEqual(BULK_COLUMNS.map((c) => c.key));
    const [row] = applyMapping(headers!, mapping, [example!]);
    expect(validateBulkRow(row!)).toEqual({});
  });

  it("maps common marketplace headers", () => {
    expect(autoMap(["Order ID", "Customer Name", "Phone", "Delivery Address", "Weight"])).toEqual([
      "reference",
      "recipient_name",
      "recipient_phone",
      "recipient_line1",
      "weight_kg",
    ]);
  });

  it("normalises local phone numbers, city IDs, tiers and money", () => {
    const b = rowToBooking({
      ...good,
      recipient_phone: "0803 123 4567",
      origin_city: "Lagos",
      service_tier: "Air Express",
      declared_value: "45,000.50",
    });
    expect(b.deliveryAddress.phone).toBe("+2348031234567");
    expect(b.originCityId).toBe("lagos");
    expect(b.serviceTier).toBe("air_express");
    expect(b.parcels[0]!.items[0]!.declaredValueMinor).toBe(4_500_050);
  });

  it("reports errors against the spreadsheet column for inline fixes", () => {
    const errors = validateBulkRow({ ...good, recipient_phone: "12", weight_kg: "", service_tier: "rocket" });
    expect(Object.keys(errors).sort()).toEqual(["recipient_phone", "service_tier", "weight_kg"]);
    expect(errors.weight_kg).toBe("Required.");
  });

  it("fills a blank sender from the default pickup address", () => {
    const row: BulkRow = { ...good, sender_name: "", sender_phone: "", sender_line1: "", sender_city: "", sender_country: "" };
    const sender = { name: "Shop", phone: "+2348012345678", line1: "1 Market Road", city: "Lagos", countryCode: "NG" };
    expect(validateBulkRow(row, sender)).toEqual({});
    expect(rowToBooking(row, sender).pickupAddress.name).toBe("Shop");
  });
});
