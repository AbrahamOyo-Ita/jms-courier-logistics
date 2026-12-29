import { z } from "zod";

/** Buy & Ship: JMS buys from an overseas store for the customer and ships it home. */
export const BUY_SHIP_STATUSES = [
  "requested",
  "quoted",
  "paid",
  "purchased",
  "received_at_hub",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type BuyShipStatus = (typeof BUY_SHIP_STATUSES)[number];

export const BUY_SHIP_STATUS_META: Record<BuyShipStatus, { label: string; customer: string }> = {
  requested: { label: "Requested", customer: "We're checking the items, stock and shipping cost. You'll get a quote." },
  quoted: { label: "Quote ready", customer: "Review the quote and pay to confirm. Prices can change after the quote expires." },
  paid: { label: "Paid", customer: "Payment received. We're placing the order with the store." },
  purchased: { label: "Purchased", customer: "Ordered from the store. It's on its way to our hub." },
  received_at_hub: { label: "Received at hub", customer: "Your items arrived at the JMS hub and are being packed for shipping." },
  shipped: { label: "Shipped", customer: "On its way to you. Follow the tracking link for each step." },
  delivered: { label: "Delivered", customer: "Delivered. Thanks for using JMS Buy & Ship." },
  cancelled: { label: "Cancelled", customer: "This request was cancelled." },
};

/** The order a paid request moves through (staff advance one step at a time). */
export const BUY_SHIP_FLOW: BuyShipStatus[] = ["requested", "quoted", "paid", "purchased", "received_at_hub", "shipped", "delivered"];
const NEXT: Partial<Record<BuyShipStatus, BuyShipStatus>> = {
  paid: "purchased",
  purchased: "received_at_hub",
  received_at_hub: "shipped",
  shipped: "delivered",
};
export const nextBuyShipStatus = (s: BuyShipStatus): BuyShipStatus | null => NEXT[s] ?? null;

export const STORE_CURRENCIES = ["USD", "GBP", "EUR", "CNY", "AED", "CAD", "NGN", "GHS"] as const;

export const buyShipItemSchema = z.object({
  productUrl: z
    .string()
    .trim()
    .max(2000)
    .regex(/^https?:\/\/[^\s]+\.[^\s]+/, "Paste the full product link, starting with https://"),
  description: z.string().trim().min(3, "Describe the item").max(500),
  options: z.string().trim().max(300).optional().or(z.literal("")),
  quantity: z.coerce.number().int().min(1).max(1000),
  unitPriceMinor: z.coerce.number().int().min(0).max(1_000_000_000),
  priceCurrency: z.enum(STORE_CURRENCIES),
});

export const buyShipRequestSchema = z.object({
  items: z.array(buyShipItemSchema).min(1).max(20),
  destinationCityId: z.string().min(1, "Choose where it should be delivered"),
  address: z.object({
    name: z.string().trim().min(2).max(120),
    phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/, "Use international format, e.g. +2348012345678"),
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional().or(z.literal("")),
  }),
  note: z.string().trim().max(2000).optional().or(z.literal("")),
});
export type BuyShipRequestInput = z.infer<typeof buyShipRequestSchema>;

export type FeeRule = { percentBps: number; minFeeMinor: number; flatFeeMinor: number };

/** Same formula as public.buy_ship_fee: max(minimum, percent of item cost) + flat fee. */
export function buyShipFee(rule: FeeRule, itemCostMinor: number): number {
  return Math.max(rule.minFeeMinor, Math.round((itemCostMinor * rule.percentBps) / 10000)) + rule.flatFeeMinor;
}

/** Payment currency follows the delivery country. */
export const currencyForCountry = (country: string): "NGN" | "GHS" | null =>
  country === "NG" ? "NGN" : country === "GH" ? "GHS" : null;
