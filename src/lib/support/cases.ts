/** Shared by the customer and staff support screens. */
export const CLAIM_BUCKET = "claim-evidence";

export const TICKET_CATEGORIES = [
  { value: "shipping", label: "Booking or shipping" },
  { value: "tracking", label: "Tracking or delivery" },
  { value: "payments", label: "Payments and refunds" },
  { value: "customs", label: "Customs, duties and documents" },
  { value: "buy_and_ship", label: "Buy & Ship" },
  { value: "business", label: "Business account" },
  { value: "account", label: "My account" },
  { value: "other", label: "Something else" },
] as const;

export type TicketCategory = (typeof TICKET_CATEGORIES)[number]["value"];
export const ticketCategoryLabel = (v: string) => TICKET_CATEGORIES.find((c) => c.value === v)?.label ?? "Other";

/** Short reference shown to customers and quoted on WhatsApp, e.g. T-1A2B3C4D. */
export const ticketRef = (id: string) => `T-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

export const CLAIM_KINDS = [
  { value: "damaged", label: "Damaged", hint: "Items arrived broken or the packaging was crushed or opened." },
  { value: "lost", label: "Lost", hint: "The shipment hasn't arrived and tracking has stopped." },
  { value: "delayed", label: "Delayed", hint: "Delivered, or still moving, well after the promised date." },
] as const;

export const CLAIM_STATUS_LABEL: Record<string, string> = {
  open: "Received",
  investigating: "Under investigation",
  approved: "Approved",
  denied: "Declined",
  paid: "Paid",
};
