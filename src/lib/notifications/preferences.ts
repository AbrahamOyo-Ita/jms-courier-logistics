import { z } from "zod";

import { NOTIFICATION_EVENT_GROUP, type NotificationChannel, type NotificationPreferenceGroup } from "./templates";

export const NOTIFICATION_CHANNELS: readonly NotificationChannel[] = ["inApp", "push", "sms", "email"];

export const NOTIFICATION_GROUP_DEFINITIONS = [
  {
    id: "shipmentUpdates",
    label: "Shipment milestones",
    description: "Booking, collection, hub scans, transit and delivery updates.",
  },
  {
    id: "deliveryExceptions",
    label: "Delivery exceptions",
    description: "Holds, customs requests, address issues and delivery attempts.",
  },
  {
    id: "paymentReceipts",
    label: "Payments and receipts",
    description:
      "Receipts, failed payments, refunds, wallet changes and invoices. Required receipts cannot be disabled.",
    required: true,
  },
  {
    id: "accountSecurity",
    label: "Account security",
    description: "New sign-ins, password changes and other account security alerts.",
    required: true,
  },
  {
    id: "oneTimeCodes",
    label: "One-time codes",
    description: "Verification and sign-in codes. These messages are always sent when requested.",
    required: true,
  },
  {
    id: "supportMessages",
    label: "Support and claims",
    description: "Ticket replies, claim updates and case outcomes.",
  },
  {
    id: "businessUpdates",
    label: "Business and developer updates",
    description: "Bulk uploads, API keys, webhooks and business pricing.",
  },
  {
    id: "marketingNews",
    label: "News and announcements",
    description: "Newsletters and optional JMS service announcements.",
  },
  { id: "riderJobs", label: "Rider job offers", description: "New work offered to your rider account." },
  { id: "partnerContracts", label: "Partner contracts", description: "Partner approval and new contract alerts." },
  {
    id: "adminAlerts",
    label: "Operations alerts",
    description: "New exceptions, applications and service-level alerts for JMS teams.",
  },
  {
    id: "legalNotices",
    label: "Legal notices",
    description: "Important notices about terms, privacy or your account. These cannot be disabled.",
    required: true,
  },
] as const satisfies readonly {
  id: NotificationPreferenceGroup;
  label: string;
  description: string;
  required?: boolean;
}[];

export type NotificationPreferences = Record<NotificationPreferenceGroup, Record<NotificationChannel, boolean>>;

const allOn = { inApp: true, push: true, sms: true, email: true } satisfies Record<NotificationChannel, boolean>;
const defaults: NotificationPreferences = {
  shipmentUpdates: { ...allOn },
  deliveryExceptions: { ...allOn },
  paymentReceipts: { ...allOn },
  accountSecurity: { ...allOn },
  oneTimeCodes: { ...allOn },
  supportMessages: { inApp: true, push: true, sms: false, email: true },
  businessUpdates: { inApp: true, push: true, sms: false, email: true },
  marketingNews: { inApp: true, push: false, sms: false, email: false },
  riderJobs: { inApp: true, push: true, sms: true, email: false },
  partnerContracts: { inApp: true, push: true, sms: true, email: true },
  adminAlerts: { inApp: true, push: true, sms: true, email: true },
  legalNotices: { ...allOn },
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = defaults;

const rowSchema = z.object({ inApp: z.boolean(), push: z.boolean(), sms: z.boolean(), email: z.boolean() });
export const notificationPreferencesSchema = z.object({
  shipmentUpdates: rowSchema,
  deliveryExceptions: rowSchema,
  paymentReceipts: rowSchema,
  accountSecurity: rowSchema,
  oneTimeCodes: rowSchema,
  supportMessages: rowSchema,
  businessUpdates: rowSchema,
  marketingNews: rowSchema,
  riderJobs: rowSchema,
  partnerContracts: rowSchema,
  adminAlerts: rowSchema,
  legalNotices: rowSchema,
});

const partialPreferencesSchema = z.object({
  shipmentUpdates: rowSchema.partial().optional(),
  deliveryExceptions: rowSchema.partial().optional(),
  paymentReceipts: rowSchema.partial().optional(),
  accountSecurity: rowSchema.partial().optional(),
  oneTimeCodes: rowSchema.partial().optional(),
  supportMessages: rowSchema.partial().optional(),
  businessUpdates: rowSchema.partial().optional(),
  marketingNews: rowSchema.partial().optional(),
  riderJobs: rowSchema.partial().optional(),
  partnerContracts: rowSchema.partial().optional(),
  adminAlerts: rowSchema.partial().optional(),
  legalNotices: rowSchema.partial().optional(),
});

export const REQUIRED_NOTIFICATION_GROUPS: ReadonlySet<NotificationPreferenceGroup> = new Set(
  NOTIFICATION_GROUP_DEFINITIONS.filter((group) => "required" in group && group.required).map((group) => group.id),
);

export function normalizeNotificationPreferences(value: unknown): NotificationPreferences {
  const parsed = partialPreferencesSchema.safeParse(value);
  const result = structuredClone(DEFAULT_NOTIFICATION_PREFERENCES);
  if (parsed.success) {
    for (const definition of NOTIFICATION_GROUP_DEFINITIONS) {
      const row = parsed.data[definition.id];
      if (row) result[definition.id] = { ...result[definition.id], ...row };
    }
  }
  for (const group of REQUIRED_NOTIFICATION_GROUPS) result[group] = { inApp: true, push: true, sms: true, email: true };
  return result;
}

export function validateNotificationPreferences(value: unknown): NotificationPreferences {
  return normalizeNotificationPreferences(notificationPreferencesSchema.parse(value));
}

export function preferenceGroupForEvent(event: keyof typeof NOTIFICATION_EVENT_GROUP) {
  return NOTIFICATION_EVENT_GROUP[event];
}

export function isPreferenceRequired(group: NotificationPreferenceGroup) {
  return REQUIRED_NOTIFICATION_GROUPS.has(group);
}
