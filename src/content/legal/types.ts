import type { ProseSection } from "@/lib/content/prose";

export type LegalSlug = "terms" | "privacy" | "prohibited-items" | "claims-policy" | "shipping-policy" | "cookies";

/** A legal page. Drafts only: every page shows "[PLACEHOLDER: legal review required]". */
export type LegalDoc = {
  slug: LegalSlug;
  /** Short name for breadcrumbs and the related-documents list. */
  name: string;
  title: string;
  highlight?: string[];
  description: string;
  /** Plain-language summary shown above the first section. */
  summary: string;
  image: { src: string; alt: string };
  sections: ProseSection[];
};
