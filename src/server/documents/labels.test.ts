// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { labelParty, perPiece, printable, renderLabels, type LabelData } from "./labels";

const label: LabelData = {
  trackingId: "JMS-NG-NG-000431",
  tier: "standard",
  pieces: 3,
  from: { city: "Lagos", name: "Ada Store", phone: "+2348031234567", address: "12 Allen Avenue, Ikeja" },
  to: { city: "Abuja", name: "Ọlá Bello", phone: "+2348031234567", address: "4 Aminu Kano Crescent, Wuse 2" },
  weightKg: 1.2,
  size: "30 × 20 × 10 cm",
  reference: "ORDER-1042",
  handover: "pickup",
  marks: ["keep_dry"],
};
const pages = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g)?.length;

describe("labels", () => {
  it("numbers one label for each piece", () => {
    expect(perPiece(label).map((l) => l.piece?.index)).toEqual([1, 2, 3]);
    expect(perPiece({ ...label, pieces: 1 })).toEqual([{ ...label, pieces: 1 }]);
  });

  it("prints one 4 × 6 in page per label, with or without a tracking ID", async () => {
    const pdf = await renderLabels([...perPiece(label), { ...label, trackingId: null }], "https://example.com");
    expect(pages(pdf)).toBe(4);
    expect(pdf.toString("latin1")).toMatch(/\/MediaBox \[0 0 288(\.0+)? 432(\.0+)?\]/);
  }, 30_000);

  it("keeps names readable in a font without their marks", () => {
    expect(printable("Ọlá Ẹ̀kọ́ × 2")).toBe("Olá Èkó × 2");
  });

  it("does not repeat the city in the address", () => {
    expect(labelParty("lagos", { name: "Ada", line1: "12 Allen Avenue", city: "Lagos" }).address).toBe(
      "12 Allen Avenue",
    );
    expect(labelParty("lagos", { name: "Ada", line1: "12 Allen Avenue", city: "Ikeja" }).address).toBe(
      "12 Allen Avenue, Ikeja",
    );
  });
});
