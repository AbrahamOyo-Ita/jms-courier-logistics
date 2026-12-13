import "server-only";

import * as webPush from "web-push";

import { brand } from "@/lib/config/brand";
import type { PortalId } from "@/lib/auth/roles";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildPushCopy,
  buildSmsCopy,
  MANDATORY_NOTIFICATION_EVENTS,
  NOTIFICATION_EVENT_GROUP,
  type NotificationChannel,
  type NotificationEvent,
  type NotificationEventName,
  type PushCopy,
  type SmsCopy,
} from "@/lib/notifications/templates";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  isPreferenceRequired,
  normalizeNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";
import { getEmailTemplate } from "@/emails/registry";
import type { EmailProps } from "@/emails/types";
import { sendJmsEmail } from "@/server/emails/send";
import { getNotificationPreferencesForUser } from "@/server/notifications/preferences";
export type InAppNotification = {
  userId: string;
  type: NotificationEventName;
  title: string;
  body: string;
  deepLink: string;
  occurredAt: string;
};

export type NotificationAdapters = {
  inApp?: (input: { event: NotificationEvent; notification: InAppNotification }) => Promise<unknown>;
  push?: (input: { event: NotificationEvent; copy: PushCopy }) => Promise<unknown>;
  sms?: (input: { event: NotificationEvent; to: string; copy: SmsCopy }) => Promise<unknown>;
  email?: (input: { event: NotificationEvent; to: string; templateId: string; props: EmailProps }) => Promise<unknown>;
};

export type ChannelDelivery = {
  status: "sent" | "skipped" | "failed";
  reason?: string;
  error?: string;
};

export type NotifyResult = {
  eventType: NotificationEventName;
  group: (typeof NOTIFICATION_EVENT_GROUP)[NotificationEventName];
  channels: Record<NotificationChannel, ChannelDelivery>;
};

const EMAIL_TEMPLATE_FOR_EVENT: Partial<Record<NotificationEventName, string>> = {
  "security.otp": "sign-in-code",
  "security.new_sign_in": "new-sign-in",
  "shipment.booked": "booking-confirmed",
  "tracking.collected": "collected-by-courier",
  "tracking.at_origin_hub": "received-at-origin-hub",
  "tracking.export_cleared": "export-customs-cleared",
  "tracking.in_transit": "international-transit",
  "tracking.at_destination_hub": "received-at-destination-hub",
  "tracking.out_for_delivery": "out-for-delivery",
  "tracking.delivered": "delivered",
  "exception.delayed": "shipment-delayed",
  "exception.on_hold": "shipment-on-hold",
  "exception.customs_hold": "customs-hold",
  "exception.delivery_attempted": "delivery-attempted",
  "exception.address_issue": "address-problem",
  "exception.damaged": "parcel-damaged",
  "exception.returned_to_sender": "returned-to-sender",
  "exception.cancelled": "booking-cancelled",
  "payment.receipt": "payment-receipt",
  "payment.failed": "payment-failed",
  "payment.refund_issued": "refund-issued",
  "payment.wallet_top_up": "wallet-top-up-successful",
  "payment.invoice_due": "invoice-due-soon",
  "payout.sent": "payout-sent",
  "payout.failed": "payout-failed",
  "support.ticket_reply": "support-reply-received",
  "partner.application_approved": "partner-application-approved",
  "rider.new_job": "rider-job-offer",
  "partner.contract_available": "partner-contract-available",
  "admin.new_exception": "operations-alert",
  "admin.new_application": "operations-alert",
  "admin.sla_breach": "operations-alert",
  "legal.notice": "legal-notice",
};

function absoluteActionUrl(value: string | undefined, fallbackPath: string) {
  try {
    return new URL(value ?? fallbackPath, brand.website).toString();
  } catch {
    return new URL(fallbackPath, brand.website).toString();
  }
}

function fallbackPath(event: NotificationEvent): string {
  const data = event.data as Record<string, unknown>;
  const trackingId = typeof data.trackingId === "string" ? data.trackingId : undefined;
  if (trackingId) return `/app/shipments/${encodeURIComponent(trackingId)}`;
  if (event.type.startsWith("payment.")) return event.type === "payment.invoice_due" ? "/biz/invoices" : "/app/wallet";
  if (event.type.startsWith("payout.")) return "/rider/earnings";
  if (event.type === "support.ticket_reply") return `/app/support/tickets/${encodeURIComponent(String(data.ticketId))}`;
  if (event.type === "admin.new_exception") return `/admin/exceptions/${encodeURIComponent(String(data.exceptionId))}`;
  if (event.type === "admin.new_application")
    return `/admin/partners/applications/${encodeURIComponent(String(data.applicationId))}`;
  if (event.type === "admin.sla_breach") return "/admin/exceptions";
  if (event.type.startsWith("admin.")) return "/admin";
  if (event.type === "partner.contract_available")
    return `/partner/contracts/${encodeURIComponent(String(data.contractId))}`;
  if (event.type.startsWith("partner.")) return "/partner";
  if (event.type === "rider.new_job") return `/rider/jobs/${encodeURIComponent(String(data.jobId))}`;
  if (event.type === "legal.notice") return `/legal/notices/${encodeURIComponent(String(data.noticeId))}`;
  if (event.type.startsWith("security.")) return "/app/account/security";
  return "/app";
}

function portalForEvent(event: NotificationEvent): PortalId {
  if (event.recipient.portal) return event.recipient.portal;
  if (event.type.startsWith("admin.")) return "admin";
  if (event.type.startsWith("rider.") || event.type.startsWith("payout.")) return "rider";
  if (event.type.startsWith("partner.")) return "partner";
  if (event.type === "payment.invoice_due") return "biz";
  return "app";
}

function detailsForEvent(event: NotificationEvent): EmailProps["details"] | undefined {
  const data = event.data as Record<string, unknown>;
  const value = (entry: unknown) => {
    if (typeof entry === "string" && entry.trim()) return entry;
    if (typeof entry === "number" && Number.isFinite(entry)) return String(entry);
    return undefined;
  };
  const details: Record<
    "rider.new_job" | "admin.new_exception" | "admin.new_application" | "admin.sla_breach" | "legal.notice",
    { label: string; value: string }[]
  > = {
    "rider.new_job": [
      { label: "Job ID", value: value(data.jobId) ?? "" },
      { label: "Pickup", value: value(data.pickupCity) ?? "" },
      { label: "Destination", value: value(data.destinationCity) ?? "" },
      { label: "Commission", value: value(data.commission) ?? "" },
    ],
    "admin.new_exception": [
      { label: "Exception ID", value: value(data.exceptionId) ?? "" },
      { label: "Tracking ID", value: value(data.trackingId) ?? "" },
    ],
    "admin.new_application": [
      { label: "Application ID", value: value(data.applicationId) ?? "" },
      { label: "Role", value: value(data.role) ?? "" },
      { label: "Applicant", value: value(data.applicantName) ?? "" },
    ],
    "admin.sla_breach": [
      { label: "Tracking ID", value: value(data.trackingId) ?? "" },
      { label: "Minutes overdue", value: value(data.minutesOverdue) ?? "" },
    ],
    "legal.notice": [
      { label: "Notice", value: value(data.title) ?? "" },
      { label: "Notice ID", value: value(data.noticeId) ?? "" },
    ],
  };
  if (event.type in details) {
    return details[event.type as keyof typeof details].filter((item) => item.value);
  }
  return undefined;
}

const EVENT_EMAIL_LABEL: Partial<Record<NotificationEventName, string>> = {
  "admin.new_exception": "New exception",
  "admin.new_application": "New application",
  "admin.sla_breach": "SLA breach",
};

function emailPropsForEvent(event: NotificationEvent, templateId: string): EmailProps {
  const data = event.data as Record<string, unknown>;
  const template = getEmailTemplate(templateId);
  const currentStep = typeof data.currentStep === "number" ? data.currentStep : template?.currentStep;
  const actionUrl = absoluteActionUrl(
    typeof data.actionUrl === "string" ? data.actionUrl : undefined,
    fallbackPath(event),
  );
  const base: EmailProps = {
    recipientName: event.recipient.name,
    recipientEmail: event.recipient.email,
    actionUrl,
    trackingId: typeof data.trackingId === "string" ? data.trackingId : undefined,
    origin: typeof data.origin === "string" ? data.origin : undefined,
    destination: typeof data.destination === "string" ? data.destination : undefined,
    service: typeof data.service === "string" ? data.service : undefined,
    eta: typeof data.eta === "string" ? data.eta : undefined,
    currentStep,
    currentStepLabel: typeof data.currentStepLabel === "string" ? data.currentStepLabel : template?.currentStepLabel,
    deliveryOtp: typeof data.deliveryOtp === "string" ? data.deliveryOtp : undefined,
    deliveredAt: typeof data.deliveredAt === "string" ? data.deliveredAt : undefined,
    confirmationType: typeof data.confirmationType === "string" ? data.confirmationType : undefined,
    proofImageUrl: typeof data.proofImageUrl === "string" ? data.proofImageUrl : undefined,
    proofImageAlt: typeof data.proofImageAlt === "string" ? data.proofImageAlt : undefined,
    reason: typeof data.reason === "string" ? data.reason : undefined,
    nextStep: typeof data.nextStep === "string" ? data.nextStep : undefined,
    newEta: typeof data.eta === "string" ? data.eta : undefined,
    eventLabel: EVENT_EMAIL_LABEL[event.type],
    details: detailsForEvent(event),
    code: typeof data.code === "string" ? data.code : undefined,
    expiresInMinutes: typeof data.expiresInMinutes === "number" ? data.expiresInMinutes : undefined,
    device: typeof data.device === "string" ? data.device : undefined,
    location: typeof data.location === "string" ? data.location : undefined,
    pickupWindow: typeof data.pickupWindow === "string" ? data.pickupWindow : undefined,
    labelPdfUrl: typeof data.labelPdfUrl === "string" ? data.labelPdfUrl : undefined,
    currency: typeof data.currency === "string" ? data.currency : undefined,
    amount: typeof data.amount === "string" ? data.amount : undefined,
    total: typeof data.amount === "string" ? data.amount : undefined,
    lineItems: Array.isArray(data.lineItems)
      ? (data.lineItems as EmailProps["lineItems"])
      : typeof data.amount === "string"
        ? [{ label: "Amount", amount: data.amount }]
        : undefined,
    reference: typeof data.reference === "string" ? data.reference : undefined,
    dueDate: typeof data.dueDate === "string" ? data.dueDate : undefined,
    ticketId: typeof data.ticketId === "string" ? data.ticketId : undefined,
    replyText: typeof data.replyText === "string" ? data.replyText : undefined,
    orderId: typeof data.orderId === "string" ? data.orderId : undefined,
    contractId: typeof data.contractId === "string" ? data.contractId : undefined,
    route: typeof data.route === "string" ? data.route : undefined,
    applicantName: typeof data.applicantName === "string" ? data.applicantName : undefined,
    state: typeof data.state === "string" ? data.state : undefined,
    status: typeof data.status === "string" ? data.status : undefined,
  };
  return { ...base, ...event.emailProps };
}

function configuredAdapters(): NotificationAdapters {
  const adapters: NotificationAdapters = {};
  const databaseReady = Boolean(supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (databaseReady) {
    adapters.inApp = async ({ event, notification }) => {
      const supabase = getSupabaseAdminClient();
      const { error } = await supabase.from("in_app_notifications").insert({
        user_id: notification.userId,
        portal: portalForEvent(event),
        event_type: notification.type,
        title: notification.title,
        body: notification.body,
        deep_link: notification.deepLink,
        created_at: notification.occurredAt,
      });
      if (error) throw new Error(`In-app notification insert failed: ${error.message}`);
      return { status: "sent" };
    };
  }

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;
  if (databaseReady && vapidPublicKey && vapidPrivateKey && vapidSubject) {
    adapters.push = async ({ event, copy }) => {
      const userId = event.recipient.userId;
      if (!userId) return { status: "skipped", reason: "missing-user-id" };
      const supabase = getSupabaseAdminClient();
      const { data: subscriptions, error } = await supabase
        .from("push_subscriptions")
        .select("id,endpoint,p256dh,auth,expiration_time")
        .eq("user_id", userId);
      if (error) throw new Error(`Push subscription lookup failed: ${error.message}`);
      if (!subscriptions?.length) return { status: "skipped", reason: "no-active-subscriptions" };

      const outcomes = await Promise.all(
        subscriptions.map(async (row) => {
          try {
            await webPush.sendNotification(
              {
                endpoint: row.endpoint,
                expirationTime: row.expiration_time,
                keys: { p256dh: row.p256dh, auth: row.auth },
              },
              JSON.stringify({ title: copy.title, body: copy.body, deepLink: copy.deepLink, actions: copy.actions }),
              {
                TTL: 60 * 60,
                urgency: "high",
                vapidDetails: { subject: vapidSubject, publicKey: vapidPublicKey, privateKey: vapidPrivateKey },
              },
            );
            return "sent" as const;
          } catch (error) {
            const statusCode = error instanceof webPush.WebPushError ? error.statusCode : null;
            if (statusCode === 404 || statusCode === 410) {
              const { error: deleteError } = await supabase
                .from("push_subscriptions")
                .delete()
                .eq("id", row.id)
                .eq("user_id", userId);
              if (deleteError)
                console.error("[notifications] failed to remove expired push subscription", deleteError.message);
            }
            return { status: "failed" as const, error: error instanceof Error ? error.message : "Unknown push error" };
          }
        }),
      );

      const delivered = outcomes.filter((outcome) => outcome === "sent").length;
      if (delivered === 0) {
        const errors = outcomes.flatMap((outcome) => (typeof outcome === "object" ? [outcome.error] : []));
        throw new Error(`Web Push failed for all ${outcomes.length} subscription(s): ${errors.join("; ")}`);
      }
      return { status: "sent", delivered, failed: outcomes.length - delivered };
    };
  }

  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.NEXT_PUBLIC_SITE_URL) {
    adapters.email = ({ to, templateId, props }) => sendJmsEmail({ to, templateId, props });
  }
  if (process.env.TERMII_API_KEY && process.env.TERMII_SENDER_ID === "JMS") {
    adapters.sms = async ({ to, copy }) => {
      const response = await fetch("https://api.ng.termii.com/api/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TERMII_API_KEY,
          to: to.replace(/[^+\d]/g, ""),
          from: "JMS",
          sms: copy.text,
          type: "plain",
          channel: "generic",
        }),
      });
      if (!response.ok) throw new Error(`Termii SMS request failed with HTTP ${response.status}.`);
      return response.json();
    };
  }
  return adapters;
}

function skipped(reason: string): ChannelDelivery {
  return { status: "skipped", reason };
}

async function deliver(run: (() => Promise<unknown>) | undefined): Promise<ChannelDelivery> {
  if (!run) return skipped("transport-not-configured");
  try {
    const outcome = await run();
    if (typeof outcome === "object" && outcome !== null && "status" in outcome && outcome.status === "skipped") {
      const reason = "reason" in outcome && typeof outcome.reason === "string" ? outcome.reason : "adapter-skipped";
      return skipped(reason);
    }
    return { status: "sent" };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message : "Unknown delivery error" };
  }
}

/**
 * Compile and fan out one event according to saved portal preferences. Recipient
 * settings are loaded server-side; if that lookup fails, optional groups fail closed.
 */
export async function notify(
  event: NotificationEvent,
  options: { preferences?: NotificationPreferences; adapters?: NotificationAdapters } = {},
): Promise<NotifyResult> {
  const group = NOTIFICATION_EVENT_GROUP[event.type];
  const portal = portalForEvent(event);
  let rawPreferences = options.preferences;
  let preferenceLookupFailed = false;
  if (!rawPreferences && event.recipient.userId) {
    rawPreferences = (await getNotificationPreferencesForUser(event.recipient.userId, portal)) ?? undefined;
    preferenceLookupFailed = !rawPreferences;
  }
  const preferences = normalizeNotificationPreferences(rawPreferences ?? DEFAULT_NOTIFICATION_PREFERENCES);
  const adapters = options.adapters ?? configuredAdapters();
  const required = MANDATORY_NOTIFICATION_EVENTS.has(event.type) || isPreferenceRequired(group);
  const channels: Record<NotificationChannel, ChannelDelivery> = {
    inApp: skipped("not-requested"),
    push: skipped("not-requested"),
    sms: skipped("not-requested"),
    email: skipped("not-requested"),
  };

  await Promise.all(
    (["inApp", "push", "sms", "email"] as const).map(async (channel) => {
      if (!required && preferenceLookupFailed) {
        channels[channel] = skipped("preferences-unavailable");
        return;
      }
      if (!required && !preferences[group][channel]) {
        channels[channel] = skipped("disabled-in-preferences");
        return;
      }

      if (channel === "inApp") {
        if (!event.recipient.userId) {
          channels.inApp = skipped("missing-user-id");
          return;
        }
        let pushCopy: PushCopy | null;
        try {
          pushCopy = buildPushCopy(event);
        } catch (error) {
          channels.inApp = { status: "failed", error: error instanceof Error ? error.message : "Invalid in-app copy" };
          return;
        }
        const notification: InAppNotification = {
          userId: event.recipient.userId,
          type: event.type,
          title: pushCopy?.title ?? "JMS update",
          body: pushCopy?.body ?? "There is a new update in your JMS account.",
          deepLink: pushCopy?.deepLink ?? fallbackPath(event),
          occurredAt: new Date().toISOString(),
        };
        channels.inApp = await deliver(adapters.inApp ? () => adapters.inApp!({ event, notification }) : undefined);
        return;
      }

      if (channel === "push") {
        let copy: PushCopy | null;
        try {
          copy = buildPushCopy(event);
        } catch (error) {
          channels.push = { status: "failed", error: error instanceof Error ? error.message : "Invalid push copy" };
          return;
        }
        if (!copy) {
          channels.push = skipped("no-push-template");
        } else if (!event.recipient.userId) {
          channels.push = skipped("missing-user-id");
        } else {
          channels.push = await deliver(adapters.push ? () => adapters.push!({ event, copy }) : undefined);
        }
        return;
      }

      if (channel === "sms") {
        let copy: SmsCopy | null;
        try {
          copy = buildSmsCopy(event);
        } catch (error) {
          channels.sms = { status: "failed", error: error instanceof Error ? error.message : "Invalid SMS copy" };
          return;
        }
        if (!copy) {
          channels.sms = skipped("no-sms-template");
        } else if (!event.recipient.phone) {
          channels.sms = skipped("missing-phone");
        } else {
          const to = event.recipient.phone;
          channels.sms = await deliver(adapters.sms ? () => adapters.sms!({ event, to, copy }) : undefined);
        }
        return;
      }

      const templateId = event.emailTemplateId ?? EMAIL_TEMPLATE_FOR_EVENT[event.type];
      if (!templateId) {
        channels.email = skipped("no-email-template");
      } else if (!event.recipient.email) {
        channels.email = skipped("missing-email");
      } else {
        const to = event.recipient.email;
        const props = emailPropsForEvent(event, templateId);
        channels.email = await deliver(
          adapters.email ? () => adapters.email!({ event, to, templateId, props }) : undefined,
        );
      }
    }),
  );

  return { eventType: event.type, group, channels };
}
