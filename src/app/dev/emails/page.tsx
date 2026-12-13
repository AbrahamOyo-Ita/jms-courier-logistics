import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { EMAIL_TEMPLATES } from "@/emails/registry";
import { EmailGallery, type EmailGalleryItem } from "./email-gallery";

export const metadata: Metadata = { title: "Email template preview", robots: { index: false, follow: false } };

/** Dev-only preview. Enable on a non-production staging deployment with ENABLE_DEV_EMAILS=true. */
export default async function DevEmailsPage() {
  await connection();
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEV_EMAILS !== "true") notFound();

  const templates: EmailGalleryItem[] = EMAIL_TEMPLATES.map((template) => ({
    id: template.id,
    group: template.group,
    label: template.label,
    subject: template.subjectLine(template.sampleProps),
    previewText: template.previewText,
  }));

  return <EmailGallery templates={templates} />;
}
