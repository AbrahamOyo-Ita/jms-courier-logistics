import type { EmailBlock, EmailContent } from "@/lib/email/layout";
import { STATUS_META, type ShipmentStatus } from "@/lib/tracking/statuses";

/** One function per email JMS sends. Content only: the look lives in layout.ts. */
export type EmailMessage = EmailContent & { subject: string };

const JOURNEY = ["Booked", "In transit", "Out for delivery", "Delivered"];
/** Where each normal status sits on the journey bar; exceptions show no bar. */
const STEP: Partial<Record<ShipmentStatus, number>> = {
  booked: 0,
  collected: 1,
  at_origin_hub: 1,
  export_cleared: 1,
  in_transit: 1,
  at_destination_hub: 1,
  out_for_delivery: 2,
  delivered: 3,
};

export function trackingEmail(p: {
  status: ShipmentStatus;
  title: string;
  body: string;
  trackingId: string;
  route?: string | null;
  eta?: string | null;
  url: string;
  /** The receiver has no account: they were given as the contact for this parcel. */
  guest?: "sender" | "receiver";
}): EmailMessage {
  const step = STEP[p.status];
  const rows: [string, string][] = [
    ["Tracking ID", p.trackingId],
    ["Status", STATUS_META[p.status].label],
  ];
  if (p.route) rows.push(["Route", p.route]);
  if (p.eta && p.status !== "delivered") rows.push(["Estimated delivery", p.eta]);
  return {
    subject: `${p.title}: ${p.trackingId}`,
    preview: p.body,
    eyebrow: "Shipment update",
    title: p.title,
    blocks: [
      { type: "text", text: p.body },
      ...(step === undefined ? [] : [{ type: "progress", steps: JOURNEY, current: step } satisfies EmailBlock]),
      { type: "details", rows },
    ],
    cta: { label: p.status === "delivered" ? "View delivery" : "Track this parcel", url: p.url },
    reason: p.guest
      ? `You received this because you are the ${p.guest} of this parcel.`
      : "You received this because shipment emails are on in your JMS notification settings.",
  };
}

export function deliveryCodeEmail(p: { trackingId: string; code: string; url: string }): EmailMessage {
  return {
    // The code stays out of the subject and preview: both show on a locked phone.
    subject: "Your JMS delivery code",
    preview: `Your parcel ${p.trackingId} is on its way to you.`,
    eyebrow: "Out for delivery",
    title: "Your delivery code",
    blocks: [
      { type: "text", text: `Parcel ${p.trackingId} is on its way to you. The rider will ask for this code at the door.` },
      { type: "code", label: "Delivery code", value: p.code },
      {
        type: "notice",
        tone: "warning",
        text: "Give the code to the rider only when the parcel is in front of you. JMS never asks for it by phone, SMS or email.",
      },
    ],
    cta: { label: "Track this parcel", url: p.url },
    reason: "You received this because you are the receiver of this parcel.",
  };
}

export function teamInviteEmail(p: {
  organization: string;
  team: "business" | "courier";
  email: string;
  url: string;
}): EmailMessage {
  return {
    subject: `Join ${p.organization} on JMS`,
    preview: `${p.organization} invited you to its JMS ${p.team === "business" ? "business account" : "courier team"}.`,
    eyebrow: "Team invitation",
    title: `Join ${p.organization} on JMS`,
    blocks: [
      {
        type: "text",
        text: `${p.organization} invited you to its JMS ${p.team === "business" ? "business account" : "courier team"}. Accept to start working with your team.`,
      },
      {
        type: "details",
        rows: [
          ["Sign in with", p.email],
          ["Invitation expires", "In 7 days"],
        ],
      },
    ],
    cta: { label: "Accept invitation", url: p.url },
    reason: `${p.organization} entered this email address. If you don't know them, ignore this message and nothing happens.`,
  };
}

export function supportReplyEmail(p: { subject: string; reply: string; reference: string }): EmailMessage {
  return {
    subject: `JMS support: ${p.subject}`,
    preview: p.reply.slice(0, 120),
    eyebrow: "JMS support",
    title: "We replied to your message",
    blocks: [
      { type: "details", rows: [["Reference", p.reference], ["About", p.subject]] },
      { type: "quote", text: p.reply },
      { type: "text", text: "Need anything else? Reply to this email and our support team will pick it up." },
    ],
    reason: "You received this because you contacted JMS support.",
  };
}

/** Which part of JMS a notice comes from, by the page it links to. */
const AREAS: [RegExp, string, string][] = [
  [/\/buy-and-ship/, "Buy & Ship", "View your request"],
  [/\/claims/, "Your claim", "View your claim"],
  [/\/support/, "JMS support", "Read and reply"],
  [/\/identity/, "Identity check", "View your identity check"],
  [/\/trips\/cases/, "Your report", "View your report"],
  [/\/trips/, "Your trip", "View your trip"],
  [/^\/driver/, "Driver update", "Open JMS"],
  [/^\/operator/, "Operator update", "Open JMS"],
];

export function noticeEmail(p: { title: string; body: string; href: string; url: string; urgent?: boolean }): EmailMessage {
  const area = AREAS.find(([pattern]) => pattern.test(p.href));
  return {
    subject: `JMS: ${p.title}`,
    preview: p.body,
    eyebrow: p.urgent ? "Important" : (area?.[1] ?? "JMS update"),
    title: p.title,
    blocks: [p.urgent ? { type: "notice", tone: "warning", text: p.body } : { type: "text", text: p.body }],
    cta: { label: area?.[2] ?? "Open JMS", url: p.url },
    reason: "You received this because of activity on your JMS account. Choose what we send in your notification settings.",
  };
}

/**
 * Supabase Auth emails. Supabase sends these itself, so they are exported to
 * supabase/templates/*.html (`pnpm emails:build`) with its {{ }} variables left in place.
 */
const confirm = (query: string) => `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&${query}`;
const IGNORE = "If this wasn't you, ignore this email. Nothing changes on your account.";

export const AUTH_EMAILS: Record<string, EmailMessage> = {
  confirmation: {
    subject: "Confirm your email for JMS",
    preview: "One tap and your JMS account is ready.",
    eyebrow: "Welcome to JMS",
    title: "Confirm your email",
    blocks: [
      {
        type: "text",
        text: "Thanks for creating a JMS account. Confirm your email address to book shipments, track parcels and get delivery updates.",
      },
    ],
    cta: { label: "Confirm my email", url: confirm("type=signup") },
    reason: "Someone used this address to create a JMS account. If it wasn't you, ignore this email and no account is activated.",
  },
  invite: {
    subject: "You're invited to JMS",
    preview: "Set your password to open your JMS staff account.",
    eyebrow: "Staff invitation",
    title: "Set up your JMS account",
    blocks: [
      {
        type: "text",
        text: "A JMS administrator created a staff account for you. Choose a password, then set up two-factor authentication to open the staff portal.",
      },
      { type: "notice", tone: "info", text: "Have an authenticator app ready on your phone. Staff accounts need it every time they sign in." },
    ],
    cta: { label: "Set my password", url: confirm("type=invite&next=/reset-password?invite=1") },
    reason: "You received this because a JMS administrator entered your email address. If you weren't expecting it, ignore this email.",
  },
  magic_link: {
    subject: "Your JMS sign-in link",
    preview: "Use this link to sign in. It works once.",
    eyebrow: "Sign in",
    title: "Your sign-in link",
    blocks: [{ type: "text", text: "Use the button below to sign in to JMS. The link works once and expires soon." }],
    cta: { label: "Sign in to JMS", url: confirm("type=magiclink") },
    reason: IGNORE,
  },
  recovery: {
    subject: "Reset your JMS password",
    preview: "Choose a new password for your JMS account.",
    eyebrow: "Account security",
    title: "Reset your password",
    blocks: [
      { type: "text", text: "We received a request to reset the password on your JMS account. The link works once and expires soon." },
      { type: "notice", tone: "info", text: "Your current password keeps working until you choose a new one." },
    ],
    cta: { label: "Choose a new password", url: confirm("type=recovery") },
    reason: "If you didn't ask for this, ignore this email. Your password stays the same.",
  },
  email_change: {
    subject: "Confirm your new email for JMS",
    preview: "Confirm the change of email on your JMS account.",
    eyebrow: "Account security",
    title: "Confirm your email change",
    blocks: [
      { type: "text", text: "You asked to change the email address on your JMS account." },
      {
        type: "details",
        rows: [
          ["From", "{{ .Email }}"],
          ["To", "{{ .NewEmail }}"],
        ],
      },
      { type: "text", text: "For your safety we email both addresses. The change is made once both are confirmed." },
    ],
    cta: { label: "Confirm the change", url: confirm("type=email_change") },
    reason: "If you didn't ask for this, don't confirm it, and change your JMS password straight away.",
  },
  reauthentication: {
    subject: "Your JMS security code",
    preview: "Use this code to confirm it's you.",
    eyebrow: "Account security",
    title: "Confirm it's you",
    blocks: [
      { type: "text", text: "Enter this code in JMS to continue. It expires soon." },
      { type: "code", label: "Security code", value: "{{ .Token }}" },
      { type: "notice", tone: "warning", text: "Never share this code. JMS staff will not ask you for it." },
    ],
    reason: IGNORE,
  },
};
