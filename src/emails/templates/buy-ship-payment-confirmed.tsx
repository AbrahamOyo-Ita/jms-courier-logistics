import { getEmailTemplateOrThrow } from "../registry";

const template = getEmailTemplateOrThrow("buy-ship-payment-confirmed");

/** Event-specific exports backed by the shared accessible JMS React Email layout. */
export const BuyShipPaymentConfirmedEmail = template.component;
export const schema = template.schema;
export const subject = template.subjectLine;
export const previewText = template.previewText;
export const plainText = template.plainText;
export const renderHtml = template.renderHtml;
export default BuyShipPaymentConfirmedEmail;
