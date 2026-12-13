import "server-only";

import { Resend } from "resend";

import { getEmailTemplateOrThrow } from "@/emails/registry";
import type { EmailProps } from "@/emails/types";

export type SendJmsEmailInput = {
  to: string | string[];
  templateId: string;
  props: EmailProps;
};

/** Render and send one typed event template. Missing delivery configuration fails closed. */
export async function sendJmsEmail({ to, templateId, props }: SendJmsEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL;

  if (!apiKey) throw new Error("RESEND_API_KEY is not configured.");
  if (!from) throw new Error("EMAIL_FROM is not configured.");
  if (!configuredOrigin) throw new Error("NEXT_PUBLIC_SITE_URL is required for email links and hosted images.");

  const origin = new URL(configuredOrigin);
  if (origin.protocol !== "https:" || origin.hostname === "localhost" || origin.hostname === "127.0.0.1") {
    throw new Error("Email delivery requires NEXT_PUBLIC_SITE_URL to be a public HTTPS origin.");
  }

  const template = getEmailTemplateOrThrow(templateId);
  const recipients = Array.isArray(to) ? to : [to];
  recipients.forEach((email) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`Invalid recipient email address: ${email}`);
  });

  const validated = template.schema.parse({ ...props, recipientEmail: recipients[0] }) as EmailProps;
  const [html, text] = await Promise.all([
    template.renderHtml(validated, { siteOrigin: origin.origin, previewTheme: "light" }),
    Promise.resolve(template.plainText(validated)),
  ]);

  const resend = new Resend(apiKey);
  const response = await resend.emails.send({
    from,
    to: recipients,
    subject: template.subjectLine(validated),
    html,
    text,
    headers:
      template.marketing && validated.unsubscribeUrl
        ? { "List-Unsubscribe": `<${validated.unsubscribeUrl}>` }
        : undefined,
  });

  if (response.error) throw new Error(`Resend rejected the JMS email: ${response.error.message}`);
  return response.data;
}
