import { brand } from "@/lib/config/brand";
import type { EmailProps } from "@/emails/types";
import type { PortalId } from "@/lib/auth/roles";

export type NotificationChannel = "inApp" | "push" | "sms" | "email";
export type NotificationPreferenceGroup =
  | "shipmentUpdates"
  | "deliveryExceptions"
  | "paymentReceipts"
  | "accountSecurity"
  | "oneTimeCodes"
  | "supportMessages"
  | "businessUpdates"
  | "marketingNews"
  | "riderJobs"
  | "partnerContracts"
  | "adminAlerts"
  | "legalNotices";

export type ShipmentNotificationData = {
  trackingId: string;
  origin: string;
  destination: string;
  service: string;
  trackingUrl?: string;
  currentStep?: number;
  currentStepLabel?: string;
  pickupWindow?: string;
  labelPdfUrl?: string;
  eta?: string;
  deliveryOtp?: string;
  deliveredAt?: string;
  confirmationType?: string;
  proofImageUrl?: string;
  proofImageAlt?: string;
  reason?: string;
  actionUrl?: string;
};

export type NotificationDataMap = {
  "security.otp": { code: string; expiresInMinutes: number; actionUrl?: string };
  "security.new_sign_in": { device: string; location: string; actionUrl?: string };
  "shipment.booked": ShipmentNotificationData;
  "tracking.collected": ShipmentNotificationData;
  "tracking.at_origin_hub": ShipmentNotificationData;
  "tracking.export_cleared": ShipmentNotificationData;
  "tracking.in_transit": ShipmentNotificationData;
  "tracking.at_destination_hub": ShipmentNotificationData;
  "tracking.out_for_delivery": ShipmentNotificationData & { deliveryOtp: string };
  "tracking.delivered": ShipmentNotificationData & { deliveredAt: string; confirmationType: string };
  "exception.on_hold": ShipmentNotificationData & { reason: string; nextStep: string };
  "exception.delayed": ShipmentNotificationData & { reason?: string; eta: string };
  "exception.customs_hold": ShipmentNotificationData & { reason: string; nextStep: string };
  "exception.delivery_attempted": ShipmentNotificationData & { reason: string };
  "exception.address_issue": ShipmentNotificationData & { reason: string };
  "exception.damaged": ShipmentNotificationData & { reason: string };
  "exception.returned_to_sender": ShipmentNotificationData & { reason: string };
  "exception.cancelled": ShipmentNotificationData & { reason: string };
  "payment.receipt": { reference: string; amount: string; currency: string; actionUrl?: string; trackingId?: string };
  "payment.failed": { reference: string; amount: string; currency: string; actionUrl?: string; trackingId?: string };
  "payment.refund_issued": {
    reference: string;
    amount: string;
    currency: string;
    actionUrl?: string;
    trackingId?: string;
  };
  "payment.wallet_top_up": { reference: string; amount: string; currency: string; actionUrl?: string };
  "payment.invoice_due": { reference: string; amount: string; currency: string; dueDate: string; actionUrl?: string };
  "payout.sent": { reference: string; amount: string; currency: string; actionUrl?: string };
  "payout.failed": { reference: string; amount: string; currency: string; actionUrl?: string };
  "support.ticket_reply": { ticketId: string; replyText: string; actionUrl?: string };
  "rider.new_job": {
    jobId: string;
    pickupCity: string;
    destinationCity: string;
    commission: string;
    actionUrl?: string;
  };
  "partner.application_approved": { actionUrl?: string };
  "partner.contract_available": { contractId: string; route: string; actionUrl?: string };
  "admin.new_exception": { exceptionId: string; trackingId: string; actionUrl?: string };
  "admin.new_application": {
    applicationId: string;
    role: "rider" | "courier";
    applicantName: string;
    actionUrl?: string;
  };
  "admin.sla_breach": { trackingId: string; minutesOverdue: number; actionUrl?: string };
  "legal.notice": { noticeId: string; title: string; actionUrl?: string };
};

export type NotificationEventName = keyof NotificationDataMap;
export type NotificationEvent = {
  [K in NotificationEventName]: {
    type: K;
    recipient: { userId?: string; email?: string; phone?: string; name?: string; portal?: PortalId };
    data: NotificationDataMap[K];
    emailTemplateId?: string;
    emailProps?: Partial<EmailProps>;
  };
}[NotificationEventName];

export type PushAction = { action: string; title: string };
export type PushCopy = { title: string; body: string; deepLink: string; actions?: PushAction[] };
export type SmsCopy = { senderId: "JMS"; text: string; maxLength: 160 };

export type CopyBuilderMap<Result> = Partial<{
  [K in NotificationEventName]: (data: NotificationDataMap[K]) => Result;
}>;

const trackingLink = (trackingId: string, supplied?: string) =>
  supplied ?? `${brand.website}/track/${encodeURIComponent(trackingId)}`;

const actionPath = (value: string | undefined, fallback: string) => {
  if (!value) return fallback;
  try {
    const url = new URL(value, brand.website);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
};

const shipmentPath = (trackingId: string) => `/app/shipments/${encodeURIComponent(trackingId)}`;
const moneyLine = (amount: string, currency: string) => {
  const value = amount.trim();
  const code = currency.trim().toUpperCase();
  const upper = value.toUpperCase();
  return upper.startsWith(`${code} `) || upper.endsWith(` ${code}`) ? value : `${value} ${code}`;
};

/** SMS stays sender-ID prefixed and short enough for one standard GSM segment. */
export const SMS_TEMPLATES: CopyBuilderMap<SmsCopy> = {
  "security.otp": ({ code, expiresInMinutes }) => ({
    senderId: "JMS",
    text: `JMS: Your sign-in code is ${code}. It expires in ${expiresInMinutes} min. Never share it.`,
    maxLength: 160,
  }),
  "security.new_sign_in": ({ device, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: New sign-in from ${device}. If this wasn't you, review security: ${actionUrl ?? `${brand.website}/app/account/security`}`,
    maxLength: 160,
  }),
  "shipment.booked": ({ trackingId, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: Booking confirmed for ${trackingId}. Track: ${trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "tracking.collected": ({ trackingId, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: Parcel ${trackingId} was collected. Track: ${trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "tracking.out_for_delivery": ({ trackingId, deliveryOtp, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: ${trackingId} is out for delivery. Code: ${deliveryOtp}. Track: ${trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "tracking.delivered": ({ trackingId, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: Parcel ${trackingId} was delivered. Track: ${trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "exception.delivery_attempted": ({ trackingId, actionUrl, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: Delivery was attempted for ${trackingId}. Arrange another try: ${actionUrl ?? trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "exception.customs_hold": ({ trackingId, actionUrl, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: Customs needs action for ${trackingId}. Review: ${actionUrl ?? trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "exception.address_issue": ({ trackingId, actionUrl, trackingUrl }) => ({
    senderId: "JMS",
    text: `JMS: Please confirm the address for ${trackingId}: ${actionUrl ?? trackingLink(trackingId, trackingUrl)}`,
    maxLength: 160,
  }),
  "payment.receipt": ({ reference, amount, currency, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: Payment ${reference} for ${moneyLine(amount, currency)} received. Receipt: ${actionUrl ?? `${brand.website}/app/wallet`}`,
    maxLength: 160,
  }),
  "payment.failed": ({ reference, amount, currency, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: Payment ${reference} for ${moneyLine(amount, currency)} failed. Try again: ${actionUrl ?? `${brand.website}/app/payments`}`,
    maxLength: 160,
  }),
  "payment.refund_issued": ({ reference, amount, currency, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: Refund ${reference} for ${moneyLine(amount, currency)} was issued. Details: ${actionUrl ?? `${brand.website}/app/wallet`}`,
    maxLength: 160,
  }),
  "payment.wallet_top_up": ({ amount, currency, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: ${moneyLine(amount, currency)} was added to your JMS wallet. Balance: ${actionUrl ?? `${brand.website}/app/wallet`}`,
    maxLength: 160,
  }),
  "payout.failed": ({ reference, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: Payout ${reference} was not confirmed. Review your bank details: ${actionUrl ?? `${brand.website}/rider/earnings`}`,
    maxLength: 160,
  }),
  "payout.sent": ({ reference, amount, currency, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: Payout ${reference} for ${moneyLine(amount, currency)} was sent. Details: ${actionUrl ?? `${brand.website}/rider/earnings`}`,
    maxLength: 160,
  }),
  "rider.new_job": ({ pickupCity, destinationCity, actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: New rider job ${pickupCity} to ${destinationCity}. Review in JMS: ${actionUrl ?? `${brand.website}/rider`}`,
    maxLength: 160,
  }),
  "partner.application_approved": ({ actionUrl }) => ({
    senderId: "JMS",
    text: `JMS: Your partner application is approved. Review your first steps: ${actionUrl ?? `${brand.website}/partner`}`,
    maxLength: 160,
  }),
};

/** Push titles and bodies are kept inside the Web Push limits (40 / 110 characters). */
export const PUSH_TEMPLATES: CopyBuilderMap<PushCopy> = {
  "security.new_sign_in": ({ device, actionUrl }) => ({
    title: "New sign-in detected",
    body: `New sign-in from ${device}. Review your account if this wasn't you.`,
    deepLink: actionPath(actionUrl, "/app/account/security"),
  }),
  "shipment.booked": ({ trackingId, actionUrl }) => ({
    title: "Booking confirmed",
    body: `Your parcel ${trackingId} is booked.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.collected": ({ trackingId, actionUrl }) => ({
    title: "Parcel collected",
    body: `${trackingId} was collected by a courier.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.at_origin_hub": ({ trackingId, actionUrl }) => ({
    title: "At origin hub",
    body: `${trackingId} was scanned at the origin hub.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.export_cleared": ({ trackingId, actionUrl }) => ({
    title: "Export customs cleared",
    body: `${trackingId} cleared export customs.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.in_transit": ({ trackingId, eta, actionUrl }) => ({
    title: "Parcel in transit",
    body: `${trackingId} is moving${eta ? `; estimated delivery ${eta}` : ""}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.at_destination_hub": ({ trackingId, actionUrl }) => ({
    title: "At destination hub",
    body: `${trackingId} reached the destination hub.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.out_for_delivery": ({ trackingId, actionUrl }) => ({
    title: "Out for delivery",
    body: `${trackingId} arrives today. Open JMS for delivery instructions.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "tracking.delivered": ({ trackingId, actionUrl }) => ({
    title: "Parcel delivered",
    body: `${trackingId} was delivered. Review the confirmation.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.on_hold": ({ trackingId, reason, actionUrl }) => ({
    title: "Parcel on hold",
    body: `${trackingId} needs attention${reason ? `: ${reason}` : ""}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.delayed": ({ trackingId, eta, actionUrl }) => ({
    title: "Delivery delayed",
    body: `${trackingId} has a new estimate: ${eta}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.customs_hold": ({ trackingId, actionUrl }) => ({
    title: "Customs action needed",
    body: `Customs needs information for ${trackingId}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.delivery_attempted": ({ trackingId, actionUrl }) => ({
    title: "Delivery was attempted",
    body: `Choose the next step for ${trackingId}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.address_issue": ({ trackingId, actionUrl }) => ({
    title: "Address needs attention",
    body: `Confirm the delivery address for ${trackingId}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.damaged": ({ trackingId, actionUrl }) => ({
    title: "Parcel damage update",
    body: `Review the damage report for ${trackingId}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.returned_to_sender": ({ trackingId, actionUrl }) => ({
    title: "Parcel returning",
    body: `${trackingId} is being returned to the sender.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "exception.cancelled": ({ trackingId, actionUrl }) => ({
    title: "Shipment cancelled",
    body: `Review the cancellation update for ${trackingId}.`,
    deepLink: actionPath(actionUrl, shipmentPath(trackingId)),
  }),
  "payment.receipt": ({ reference, amount, currency, actionUrl, trackingId }) => ({
    title: "Payment confirmed",
    body: `${moneyLine(amount, currency)} received · ${reference}`,
    deepLink: actionPath(actionUrl, trackingId ? shipmentPath(trackingId) : "/app/wallet"),
  }),
  "payment.failed": ({ reference, actionUrl, trackingId }) => ({
    title: "Payment needs attention",
    body: `Payment ${reference} was not confirmed. Try again.`,
    deepLink: actionPath(actionUrl, trackingId ? shipmentPath(trackingId) : "/app/wallet"),
  }),
  "payment.refund_issued": ({ amount, currency, actionUrl, trackingId }) => ({
    title: "Refund issued",
    body: `${moneyLine(amount, currency)} was sent to the original payment method.`,
    deepLink: actionPath(actionUrl, trackingId ? shipmentPath(trackingId) : "/app/wallet"),
  }),
  "payment.wallet_top_up": ({ amount, currency, actionUrl }) => ({
    title: "Wallet topped up",
    body: `${moneyLine(amount, currency)} was added to your JMS wallet.`,
    deepLink: actionPath(actionUrl, "/app/wallet"),
  }),
  "payment.invoice_due": ({ reference, dueDate, actionUrl }) => ({
    title: "Invoice due soon",
    body: `Invoice ${reference} is due ${dueDate}.`,
    deepLink: actionPath(actionUrl, "/biz/invoices"),
  }),
  "payout.sent": ({ reference, amount, currency, actionUrl }) => ({
    title: "Payout sent",
    body: `${moneyLine(amount, currency)} was sent · ${reference}.`,
    deepLink: actionPath(actionUrl, "/rider/earnings"),
  }),
  "payout.failed": ({ reference, actionUrl }) => ({
    title: "Payout needs attention",
    body: `Payout ${reference} was not confirmed. Review your bank details.`,
    deepLink: actionPath(actionUrl, "/rider/earnings"),
  }),
  "support.ticket_reply": ({ ticketId, actionUrl }) => ({
    title: "Support replied",
    body: `There is a new reply on ticket ${ticketId}.`,
    deepLink: actionPath(actionUrl, "/app/support"),
  }),
  "rider.new_job": ({ jobId, pickupCity, destinationCity, actionUrl }) => ({
    title: "New rider job nearby",
    body: `Pickup ${pickupCity}; deliver to ${destinationCity}. Review before accepting.`,
    deepLink: actionPath(actionUrl, `/rider/jobs/${encodeURIComponent(jobId)}`),
  }),
  "partner.application_approved": ({ actionUrl }) => ({
    title: "Partner application approved",
    body: "Your JMS partner account is ready for its first setup steps.",
    deepLink: actionPath(actionUrl, "/partner"),
  }),
  "partner.contract_available": ({ contractId, route, actionUrl }) => ({
    title: "Partner contract available",
    body: `Contract ${contractId} is open for ${route}.`,
    deepLink: actionPath(actionUrl, `/partner/contracts/${encodeURIComponent(contractId)}`),
  }),
  "admin.new_exception": ({ exceptionId, trackingId, actionUrl }) => ({
    title: "New shipment exception",
    body: `${exceptionId} needs review · ${trackingId}.`,
    deepLink: actionPath(actionUrl, `/admin/exceptions/${encodeURIComponent(exceptionId)}`),
  }),
  "admin.new_application": ({ applicationId, role, applicantName, actionUrl }) => ({
    title: "New application to review",
    body: `${applicantName} submitted a ${role} application.`,
    deepLink: actionPath(actionUrl, `/admin/partners/applications/${encodeURIComponent(applicationId)}`),
  }),
  "admin.sla_breach": ({ trackingId, minutesOverdue, actionUrl }) => ({
    title: "Shipment SLA breached",
    body: `${trackingId} is ${minutesOverdue} minutes past its SLA.`,
    deepLink: actionPath(actionUrl, "/admin/exceptions"),
  }),
  "legal.notice": ({ noticeId, title, actionUrl }) => ({
    title: "JMS account notice",
    body: title,
    deepLink: actionPath(actionUrl, `/legal/notices/${encodeURIComponent(noticeId)}`),
  }),
};

export const NOTIFICATION_EVENT_GROUP: Record<NotificationEventName, NotificationPreferenceGroup> = {
  "security.otp": "oneTimeCodes",
  "security.new_sign_in": "accountSecurity",
  "shipment.booked": "shipmentUpdates",
  "tracking.collected": "shipmentUpdates",
  "tracking.at_origin_hub": "shipmentUpdates",
  "tracking.export_cleared": "shipmentUpdates",
  "tracking.in_transit": "shipmentUpdates",
  "tracking.at_destination_hub": "shipmentUpdates",
  "tracking.out_for_delivery": "shipmentUpdates",
  "tracking.delivered": "shipmentUpdates",
  "exception.on_hold": "deliveryExceptions",
  "exception.delayed": "deliveryExceptions",
  "exception.customs_hold": "deliveryExceptions",
  "exception.delivery_attempted": "deliveryExceptions",
  "exception.address_issue": "deliveryExceptions",
  "exception.damaged": "deliveryExceptions",
  "exception.returned_to_sender": "deliveryExceptions",
  "exception.cancelled": "deliveryExceptions",
  "payment.receipt": "paymentReceipts",
  "payment.failed": "paymentReceipts",
  "payment.refund_issued": "paymentReceipts",
  "payment.wallet_top_up": "paymentReceipts",
  "payment.invoice_due": "paymentReceipts",
  "payout.sent": "paymentReceipts",
  "payout.failed": "paymentReceipts",
  "support.ticket_reply": "supportMessages",
  "rider.new_job": "riderJobs",
  "partner.application_approved": "partnerContracts",
  "partner.contract_available": "partnerContracts",
  "admin.new_exception": "adminAlerts",
  "admin.new_application": "adminAlerts",
  "admin.sla_breach": "adminAlerts",
  "legal.notice": "legalNotices",
};

export const MANDATORY_NOTIFICATION_EVENTS: ReadonlySet<NotificationEventName> = new Set([
  "security.otp",
  "security.new_sign_in",
  "payment.receipt",
  "legal.notice",
]);

export function buildSmsCopy(event: NotificationEvent): SmsCopy | null {
  const builder = SMS_TEMPLATES[event.type] as ((data: NotificationDataMap[typeof event.type]) => SmsCopy) | undefined;
  if (!builder) return null;
  const copy = builder(event.data as never);
  if (copy.text.length > copy.maxLength) {
    throw new RangeError(`SMS template ${event.type} is ${copy.text.length} characters; maximum is ${copy.maxLength}.`);
  }
  return copy;
}

export function buildPushCopy(event: NotificationEvent): PushCopy | null {
  const builder = PUSH_TEMPLATES[event.type] as
    ((data: NotificationDataMap[typeof event.type]) => PushCopy) | undefined;
  if (!builder) return null;
  const copy = builder(event.data as never);
  if (copy.title.length > 40) throw new RangeError(`Push title for ${event.type} exceeds 40 characters.`);
  const body = copy.body.length > 110 ? `${copy.body.slice(0, 107).trimEnd()}…` : copy.body;
  if (!copy.deepLink.startsWith("/")) throw new Error(`Push deep link for ${event.type} must be a relative path.`);
  return { ...copy, body };
}
