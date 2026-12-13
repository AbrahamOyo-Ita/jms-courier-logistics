import { getEmailTemplateOrThrow } from "../registry";

const template = getEmailTemplateOrThrow("support-ticket-resolved");

/** Event-specific exports backed by the shared accessible JMS React Email layout. */
export const SupportTicketResolvedEmail = template.component;
export const schema = template.schema;
export const subject = template.subjectLine;
export const previewText = template.previewText;
export const plainText = template.plainText;
export const renderHtml = template.renderHtml;
export default SupportTicketResolvedEmail;
