import { claimsPolicy } from "./claims-policy";
import { cookies } from "./cookies";
import { privacy } from "./privacy";
import { prohibitedItems } from "./prohibited-items";
import { shippingPolicy } from "./shipping-policy";
import { terms } from "./terms";
import type { LegalDoc, LegalSlug } from "./types";

export type { LegalDoc, LegalSlug } from "./types";

/** Draft legal documents, in footer order. All await legal review. */
export const LEGAL_DOCS: Record<LegalSlug, LegalDoc> = {
  terms,
  privacy,
  "prohibited-items": prohibitedItems,
  "claims-policy": claimsPolicy,
  "shipping-policy": shippingPolicy,
  cookies,
};

export const LEGAL_SLUGS = Object.keys(LEGAL_DOCS) as LegalSlug[];

/** Shown on every legal page until JMS supplies the real date with the reviewed text. */
export const LEGAL_LAST_UPDATED = "[PLACEHOLDER: last updated date, set after legal review]";
