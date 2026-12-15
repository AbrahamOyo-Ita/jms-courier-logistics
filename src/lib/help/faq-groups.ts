import type { HelpCategorySlug } from "./types";
import { normalise, queryTerms } from "./search";

/**
 * FAQ groups for /faq, keyed by the `category` column of the `faqs` CMS table. Unknown
 * categories fall into "Other questions" so a new CMS row is never hidden.
 */
export type FaqGroup = { key: string; label: string; helpCategory: HelpCategorySlug };

export const FAQ_GROUPS: FaqGroup[] = [
  { key: "shipping", label: "Shipping and booking", helpCategory: "shipping" },
  { key: "coverage", label: "Coverage and routes", helpCategory: "shipping" },
  { key: "tracking", label: "Tracking and delivery", helpCategory: "tracking" },
  { key: "pricing", label: "Pricing", helpCategory: "payments" },
  { key: "billing", label: "Payments and wallet", helpCategory: "payments" },
  { key: "customs", label: "Customs and international", helpCategory: "customs" },
  { key: "claims", label: "Insurance and claims", helpCategory: "shipping" },
  { key: "business", label: "Business accounts", helpCategory: "business" },
  { key: "partners", label: "Riders and partners", helpCategory: "riders-and-partners" },
  { key: "account", label: "Account and app", helpCategory: "account" },
];

const OTHER: FaqGroup = { key: "other", label: "Other questions", helpCategory: "account" };

export function faqGroupFor(category: string): FaqGroup {
  return FAQ_GROUPS.find((g) => g.key === category) ?? OTHER;
}

export function faqAnchor(id: string): string {
  return `faq-${id}`;
}

/** FAQs grouped in FAQ_GROUPS order (then "other"), each group sorted by sortOrder. Empty groups are dropped. */
export function groupFaqs<T extends { category: string; sortOrder: number }>(
  faqs: readonly T[],
): { group: FaqGroup; faqs: T[] }[] {
  const order = [...FAQ_GROUPS, OTHER];
  return order
    .map((group) => ({
      group,
      faqs: faqs.filter((f) => faqGroupFor(f.category).key === group.key).sort((a, b) => a.sortOrder - b.sortOrder),
    }))
    .filter((g) => g.faqs.length > 0);
}

/** FAQs where every query term appears in the question, answer or group label. Empty query: all. */
export function filterFaqs<T extends { question: string; answer: string; category: string }>(
  faqs: readonly T[],
  query: string,
): T[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [...faqs];
  return faqs.filter((f) => {
    const hay = normalise(`${f.question} ${f.answer} ${faqGroupFor(f.category).label}`);
    return terms.every((t) => hay.includes(t));
  });
}
