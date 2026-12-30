import { z } from "zod";

import { SERVICE_TIERS, TIER_META, type ServiceTier } from "@/lib/network/types";

/**
 * The JMS shipping ticket: what is written on it, wherever it appears. The home page, the
 * preview at /admin/labels (shipping-ticket.tsx) and the 4 × 6 in PDF
 * (server/documents/labels.tsx) all show this one shape.
 */

export const HANDLING_MARKS = {
  keep_dry: "Keep dry",
  this_way_up: "This way up",
  handle_with_care: "Handle with care",
  heavy: "Heavy, lift with two",
  do_not_stack: "Do not stack",
} as const;
export type HandlingMark = keyof typeof HANDLING_MARKS;
export const HANDLING_MARK_IDS = Object.keys(HANDLING_MARKS) as [HandlingMark, ...HandlingMark[]];

/** The boxes on the stub, ticked by hand at each handover. */
export const HANDOVERS = ["Collected", "Hub", "On the road", "Delivered"] as const;

export type TicketParty = { city: string; name: string; phone?: string; address?: string };
export type Ticket = {
  /** Only a booking has one (CLAUDE.md A5 rule 3). Without it the stub has a line to write on. */
  trackingId: string | null;
  tier: ServiceTier | null;
  pieces: number;
  from: TicketParty;
  to: TicketParty;
  weightKg: number | null;
  size: string | null;
  reference: string | null;
  handover: "pickup" | "drop_off" | null;
  marks: HandlingMark[];
};

const TRAVELS = { bike: "By bike", van: "By van", air: "By air", road: "By road", sea: "By sea" } as const;

export const serviceName = (tier: ServiceTier | null) => (tier ? TIER_META[tier].label : "JMS");
export const travelsBy = (tier: ServiceTier | null) => (tier ? TRAVELS[TIER_META[tier].mode] : "Courier & Logistics");
export const piecesText = (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`;

/** The cells in the middle of the ticket, in reading order. */
export function ticketCells(t: Ticket): { term: string; value: string }[] {
  return [
    { term: "Weight", value: t.weightKg ? `${Number(t.weightKg.toFixed(2))} kg` : "" },
    { term: "Size", value: t.size ?? "" },
    { term: "Your order", value: t.reference ?? "" },
    {
      term: "Collection",
      value: t.handover === "pickup" ? "Pickup from door" : t.handover === "drop_off" ? "Dropped off" : "",
    },
    { term: "Delivery", value: "To the door" },
    { term: "Proof", value: "Code or signature" },
  ];
}

/** "30 × 20 × 10 cm" from millimetres. */
export const sizeText = (lengthMm: number, widthMm: number, heightMm: number) =>
  `${[lengthMm, widthMm, heightMm].map((mm) => Number((mm / 10).toFixed(1))).join(" × ")} cm`;

/** The most labels one print can hold when each piece gets its own. */
export const MAX_PIECE_LABELS = 50;

const text = (label: string, max: number) =>
  z.string().trim().min(2, `Enter ${label}`).max(max, `Keep ${label} under ${max} characters`);
const optional = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const measure = (label: string, max: number) =>
  z.coerce
    .number({ error: `Enter ${label}` })
    .positive(`Enter ${label}`)
    .max(max, `Check ${label}`);

const party = (who: string) =>
  z.object({
    name: text(`the ${who}'s name`, 80),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]{7,20}$/, `Enter the ${who}'s phone number`),
    address: text(`the ${who}'s address`, 160),
    city: text(`the ${who}'s city`, 40),
  });

const marks = z.array(z.enum(HANDLING_MARK_IDS)).max(HANDLING_MARK_IDS.length).default([]);

/** A ticket filled in by hand. It has no tracking ID: only a booking gives one. */
export const handTicketSchema = z.object({
  tier: z.enum(SERVICE_TIERS, { error: "Choose a service" }),
  from: party("sender"),
  to: party("receiver"),
  pieces: z.coerce
    .number({ error: "Enter the number of pieces" })
    .int()
    .min(1, "At least 1 piece")
    .max(MAX_PIECE_LABELS, `${MAX_PIECE_LABELS} pieces at most`),
  weightKg: measure("the weight", 5000),
  lengthCm: measure("the length", 1200),
  widthCm: measure("the width", 1200),
  heightCm: measure("the height", 1200),
  reference: optional(40),
  handover: z.enum(["pickup", "drop_off"]),
  marks,
});
export type HandTicket = z.infer<typeof handTicketSchema>;

/** What the server accepts: a booking's ticket (its details are read there), or one by hand. */
export const labelRequestSchema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("booking"), trackingId: z.string().max(40), marks, perPiece: z.boolean() }),
  z.object({ source: z.literal("hand"), ticket: handTicketSchema, perPiece: z.boolean() }),
]);
export type LabelRequest = z.input<typeof labelRequestSchema>;

export function ticketFromHand(h: HandTicket): Ticket {
  return {
    trackingId: null,
    tier: h.tier,
    pieces: h.pieces,
    from: h.from,
    to: h.to,
    weightKg: h.weightKg,
    size: sizeText(h.lengthCm * 10, h.widthCm * 10, h.heightCm * 10),
    reference: h.reference || null,
    handover: h.handover,
    marks: h.marks,
  };
}
