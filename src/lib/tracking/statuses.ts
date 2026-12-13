/**
 * Shipment status vocabulary (Phase 4 spec, CLAUDE.md §A5 rule 4).
 * Milestones run in order. Domestic shipments skip the customs milestone.
 * Exceptions can occur at any point and do not advance the milestone index.
 */

export const MILESTONES = [
  "booked",
  "collected",
  "at_origin_hub",
  "export_cleared",
  "in_transit",
  "at_destination_hub",
  "out_for_delivery",
  "delivered",
] as const;

export const EXCEPTIONS = [
  "on_hold",
  "customs_hold",
  "delivery_attempted",
  "address_issue",
  "damaged",
  "returned_to_sender",
  "cancelled",
] as const;

export type Milestone = (typeof MILESTONES)[number];
export type ExceptionStatus = (typeof EXCEPTIONS)[number];
export type ShipmentStatus = Milestone | ExceptionStatus;

/** Milestones that only apply to international shipments. */
export const CUSTOMS_MILESTONES: readonly Milestone[] = ["export_cleared"];

export type StatusTone = "neutral" | "info" | "progress" | "active" | "success" | "warning" | "danger";

type StatusMeta = {
  label: string;
  /** One-sentence plain-language explanation, shown in timelines and help. */
  description: string;
  tone: StatusTone;
  kind: "milestone" | "exception";
};

export const STATUS_META: Record<ShipmentStatus, StatusMeta> = {
  booked: {
    label: "Booked",
    description: "Your shipment is booked and paid. A tracking ID has been issued.",
    tone: "neutral",
    kind: "milestone",
  },
  collected: {
    label: "Collected",
    description: "We have your parcel. It was picked up or dropped off at a JMS office.",
    tone: "info",
    kind: "milestone",
  },
  at_origin_hub: {
    label: "At origin hub",
    description: "Checked in, weighed and scanned at the origin hub.",
    tone: "info",
    kind: "milestone",
  },
  export_cleared: {
    label: "Export cleared",
    description: "Export customs formalities are complete.",
    tone: "progress",
    kind: "milestone",
  },
  in_transit: {
    label: "In transit",
    description: "Moving between cities or countries by air, road or sea.",
    tone: "progress",
    kind: "milestone",
  },
  at_destination_hub: {
    label: "At destination hub",
    description: "Arrived at the destination hub, including import customs where needed.",
    tone: "progress",
    kind: "milestone",
  },
  out_for_delivery: {
    label: "Out for delivery",
    description: "A JMS rider is on the way. Have your delivery code ready.",
    tone: "active",
    kind: "milestone",
  },
  delivered: {
    label: "Delivered",
    description: "Delivered with proof of delivery.",
    tone: "success",
    kind: "milestone",
  },
  on_hold: {
    label: "On hold",
    description: "Paused while we resolve an issue. We will contact you.",
    tone: "warning",
    kind: "exception",
  },
  customs_hold: {
    label: "Customs hold",
    description: "Held by customs. Documents or duties may be required.",
    tone: "warning",
    kind: "exception",
  },
  delivery_attempted: {
    label: "Delivery attempted",
    description: "We tried to deliver but could not. We will try again or contact you.",
    tone: "warning",
    kind: "exception",
  },
  address_issue: {
    label: "Address issue",
    description: "We need help finding the delivery address.",
    tone: "warning",
    kind: "exception",
  },
  damaged: {
    label: "Damaged",
    description: "Damage was recorded. Our claims team has been alerted.",
    tone: "danger",
    kind: "exception",
  },
  returned_to_sender: {
    label: "Returned to sender",
    description: "The shipment is on its way back to the sender.",
    tone: "danger",
    kind: "exception",
  },
  cancelled: {
    label: "Cancelled",
    description: "This shipment was cancelled.",
    tone: "danger",
    kind: "exception",
  },
};

export function isMilestone(status: ShipmentStatus): status is Milestone {
  return (MILESTONES as readonly string[]).includes(status);
}

export function isShipmentStatus(value: string): value is ShipmentStatus {
  return value in STATUS_META;
}

/** The ordered milestones a shipment will pass through. */
export function milestonesFor(opts: { international: boolean }): Milestone[] {
  return opts.international ? [...MILESTONES] : MILESTONES.filter((m) => !CUSTOMS_MILESTONES.includes(m));
}
