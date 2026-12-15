/** Client-safe: imported by the developer console as well as the OpenAPI spec. */
/** Webhook event types, in the order they usually occur. */
export const WEBHOOK_EVENTS = [
  { type: "shipment.booked", description: "A shipment was created and paid. Its tracking ID is final." },
  {
    type: "shipment.status_updated",
    description: "A new milestone was recorded (collected, at origin hub, in transit, out for delivery and so on).",
  },
  {
    type: "shipment.exception",
    description: "Something needs attention: customs hold, delivery attempted, address issue, damage or on hold.",
  },
  { type: "shipment.delivered", description: "Delivered, with proof of delivery recorded." },
  { type: "shipment.returned", description: "The shipment is on its way back to the sender." },
  { type: "shipment.cancelled", description: "The shipment was cancelled before collection." },
] as const;
export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number]["type"];
