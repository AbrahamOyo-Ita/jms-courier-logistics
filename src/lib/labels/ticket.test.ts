import { describe, expect, it } from "vitest";

import { handTicketSchema, labelRequestSchema, piecesText, sizeText, ticketCells, ticketFromHand } from "./ticket";

const typed = {
  tier: "standard",
  from: { name: "Ada Store", phone: "+234 803 123 4567", address: "12 Allen Avenue", city: "Lagos" },
  to: { name: "T. Bello", phone: "08031234567", address: "4 Aminu Kano Crescent", city: "Abuja" },
  pieces: "2",
  weightKg: "1.25",
  lengthCm: "30",
  widthCm: "20",
  heightCm: "10.5",
  reference: "",
  handover: "pickup",
  marks: ["keep_dry"],
};

describe("a ticket filled in by hand", () => {
  it("turns what was typed into a ticket, without a tracking ID", () => {
    const ticket = ticketFromHand(handTicketSchema.parse(typed));
    expect(ticket).toMatchObject({
      trackingId: null,
      pieces: 2,
      weightKg: 1.25,
      size: "30 × 20 × 10.5 cm",
      reference: null,
    });
  });

  it("names each missing detail", () => {
    const result = handTicketSchema.safeParse({
      ...typed,
      weightKg: "",
      pieces: "0",
      to: { ...typed.to, phone: "call me" },
    });
    expect(result.error?.issues.map((i) => i.message).sort()).toEqual([
      "At least 1 piece",
      "Enter the receiver's phone number",
      "Enter the weight",
    ]);
  });

  it("cannot carry a tracking ID of its own", () => {
    const request = labelRequestSchema.parse({
      source: "hand",
      ticket: { ...typed, trackingId: "JMS-NG-NG-000001" },
      perPiece: false,
    });
    expect(JSON.stringify(request)).not.toContain("JMS-NG-NG-000001");
  });
});

it("writes the cells, sizes and pieces the way people read them", () => {
  expect(sizeText(300, 205, 100)).toBe("30 × 20.5 × 10 cm");
  expect([piecesText(1), piecesText(3)]).toEqual(["1 piece", "3 pieces"]);
  const cells = ticketCells({ ...ticketFromHand(handTicketSchema.parse(typed)), weightKg: 0.1 + 0.2 });
  expect(cells[0]).toEqual({ term: "Weight", value: "0.3 kg" });
});
