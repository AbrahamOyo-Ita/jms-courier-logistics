import type { FaqItem, FeatureItem } from "@/components/marketing/page/blocks";
import {
  BadgeCheck,
  Camera,
  ClipboardCheck,
  Eye,
  HeartHandshake,
  Lock,
  MessageSquareWarning,
  PackageCheck,
  Scale,
  ShieldCheck,
} from "lucide-react";

/**
 * Shared partner-page content. Facts about commissions, settlement timing and
 * minimum requirements the client has not supplied stay as placeholders.
 */

export const RIDER_APPLY = "/partners/apply/rider";
export const COURIER_APPLY = "/partners/apply/courier";

/** How approval works (A5 rule 9: nobody works until JMS staff approve them). */
export function approvalSteps(kind: "rider" | "company") {
  return [
    {
      title: "Apply online",
      body:
        kind === "rider"
          ? "Fill in the rider application on your phone. It takes a few minutes, and you can save and come back."
          : "Tell us about your company, your fleet and the routes and areas you cover.",
    },
    {
      title: "Upload documents",
      body:
        kind === "rider"
          ? "Take photos of your ID, licence and vehicle papers with your phone camera, plus a clear selfie."
          : "Upload your business registration, operating licence, insurance and the ID of a director.",
    },
    {
      title: "JMS reviews every application",
      body: "A member of the JMS partner team checks each document by hand. We contact you if anything is missing or unclear.",
    },
    {
      title: kind === "rider" ? "Get approved and go online" : "Get approved and start taking jobs",
      body:
        kind === "rider"
          ? "Once approved, your account is switched on. Go online in the JMS app and accept your first job."
          : "Once approved, your team gets access to the partner portal and the job board.",
    },
  ];
}

export const CONDUCT: FeatureItem[] = [
  {
    icon: PackageCheck,
    title: "Scan every handover",
    body: "Every parcel is scanned when it changes hands, so the tracking history is complete and nothing goes missing quietly.",
  },
  {
    icon: Camera,
    title: "Confirm every delivery",
    body: "Delivery is confirmed with the receiver's one-time code, a signature or a photo. No proof, no delivery.",
  },
  {
    icon: Lock,
    title: "Protect customer details",
    body: "Addresses and phone numbers are for delivering only. Never share, copy or reuse them.",
  },
  {
    icon: Scale,
    title: "Refuse prohibited goods",
    body: "If a parcel looks unsafe or doesn't match its description, don't move it. Report it in the app.",
  },
  {
    icon: ShieldCheck,
    title: "Stay safe on the road",
    body: "Follow traffic laws, wear the right safety gear and never use your phone while moving.",
  },
  {
    icon: HeartHandshake,
    title: "Treat people with respect",
    body: "Be polite to senders, receivers and colleagues. Harassment or threats end a partnership.",
  },
];

export const TRUST: FeatureItem[] = [
  {
    icon: BadgeCheck,
    title: "Every partner is verified",
    body: "Riders and companies only work after JMS staff approve them, so customers know who is carrying their goods.",
  },
  {
    icon: Eye,
    title: "Every action is recorded",
    body: "Scans, handovers and deliveries are logged with time and place. Records are never edited, only added to.",
  },
  {
    icon: ClipboardCheck,
    title: "Fair, documented reviews",
    body: "Ratings and delivery records are visible to you, and decisions about your account are explained.",
  },
  {
    icon: MessageSquareWarning,
    title: "Help when something goes wrong",
    body: "Report a problem, an unsafe parcel or an incident from the app and the JMS team responds.",
  },
];

export const PARTNER_FAQS_COMMON: FaqItem[] = [
  {
    question: "Does JMS approve every partner?",
    answer:
      "Yes. Every rider and every courier or freight company is reviewed by JMS staff before doing any work. Applying does not guarantee approval.",
  },
  {
    question: "Do I need to download an app?",
    answer:
      "No app store download is needed. The JMS app runs in your phone's browser, and you can add it to your home screen so it opens like any other app. On iPhone, open it in Safari, tap Share, then Add to Home Screen.",
  },
  {
    question: "Is there a fee to apply?",
    answer:
      "JMS will never ask you to pay anyone to speed up your application. If someone asks you for money in JMS's name, report it to us.",
  },
];
