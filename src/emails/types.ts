import type * as React from "react";
import type { ZodTypeAny } from "zod";

export type EmailTone = "info" | "success" | "warning" | "danger";
export type EmailKind = "account" | "shipment" | "money" | "alert" | "support" | "business" | "marketing";
export type EmailTheme = "light" | "dark";

export type EmailLineItem = { label: string; amount: string };
export type EmailArticle = { title: string; url: string; excerpt: string; imageUrl?: string };
export type EmailDetail = { label: string; value: string };

/** Props accepted by the shared branded React Email renderer. */
export type EmailProps = {
  recipientName?: string;
  recipientEmail?: string;
  actionUrl?: string;
  preferenceUrl?: string;
  unsubscribeUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  supportWhatsApp?: string;
  siteOrigin?: string;
  previewTheme?: EmailTheme;

  trackingId?: string;
  origin?: string;
  destination?: string;
  service?: string;
  eta?: string;
  currentStep?: number;
  currentStepLabel?: string;
  weightKg?: string;
  pieces?: number;
  declaredValue?: string;
  deliveryOtp?: string;
  proofImageUrl?: string;
  proofImageAlt?: string;
  deliveredAt?: string;
  confirmationType?: string;

  currency?: string;
  lineItems?: EmailLineItem[];
  fuelSurcharge?: string;
  handling?: string;
  insurance?: string;
  total?: string;
  amount?: string;
  paymentMethodLast4?: string;
  reference?: string;
  dueDate?: string;
  period?: string;
  walletBalance?: string;

  code?: string;
  expiresInMinutes?: number;
  reason?: string;
  nextStep?: string;
  device?: string;
  location?: string;
  oldEmail?: string;
  newEmail?: string;
  state?: string;
  status?: string;
  date?: string;
  quoteExpiresAt?: string;
  pickupWindow?: string;
  officeName?: string;
  officeAddress?: string;
  officeHours?: string;
  qrCodeUrl?: string;
  labelPdfUrl?: string;
  photos?: { url: string; alt: string }[];
  orderId?: string;
  claimId?: string;
  ticketId?: string;
  replyText?: string;
  ratingUrl?: string;
  successCount?: number;
  errorCount?: number;
  rowCount?: number;
  errorFileUrl?: string;
  apiKeyLabel?: string;
  endpointUrl?: string;
  lastError?: string;
  newPrice?: string;
  contractId?: string;
  route?: string;
  applicantName?: string;
  newEta?: string;
  bannerImageUrl?: string;
  articles?: EmailArticle[];
  details?: EmailDetail[];

  /** Optional copy-only context for messages whose event is a requested/completed variant. */
  eventLabel?: string;
};

export type EmailSeed = {
  id: string;
  group: string;
  label: string;
  kind: EmailKind;
  eyebrow: string;
  heading: string;
  paragraph: string;
  subject: string | ((props: EmailProps) => string);
  previewText: string;
  actionLabel?: string;
  tone?: EmailTone;
  toneLabel?: string;
  withShipment?: boolean;
  withMoney?: boolean;
  marketing?: boolean;
  requiredProps?: (keyof EmailProps)[];
  optionalProps?: (keyof EmailProps)[];
  currentStep?: number;
  currentStepLabel?: string;
  /** The seed's own sample is only used by previews and tests, never by live delivery. */
  sample?: Partial<EmailProps>;
};

export type EmailComponentProps = EmailProps & { previewTheme?: EmailTheme; siteOrigin?: string };
export type EmailComponent = React.ComponentType<EmailComponentProps>;
export type EmailHtmlOptions = { previewTheme?: EmailTheme; siteOrigin?: string };

export type EmailTemplate = EmailSeed & {
  schema: ZodTypeAny;
  component: EmailComponent;
  subjectLine: (props: EmailProps) => string;
  plainText: (props: EmailProps) => string;
  renderHtml: (props: EmailProps, options?: EmailHtmlOptions) => Promise<string>;
  sampleProps: EmailProps;
};
