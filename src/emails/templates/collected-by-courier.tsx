import { getEmailTemplateOrThrow } from "../registry";

const template = getEmailTemplateOrThrow("collected-by-courier");

/** Event-specific exports backed by the shared accessible JMS React Email layout. */
export const CollectedByCourierEmail = template.component;
export const schema = template.schema;
export const subject = template.subjectLine;
export const previewText = template.previewText;
export const plainText = template.plainText;
export const renderHtml = template.renderHtml;
export default CollectedByCourierEmail;
