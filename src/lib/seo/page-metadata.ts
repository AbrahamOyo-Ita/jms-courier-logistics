import type { Metadata } from "next";

import { brand } from "@/lib/config/brand";

/**
 * Metadata for a marketing page (A6): title, description, canonical URL and a per-page
 * Open Graph image rendered by /og from the page's own title and eyebrow.
 */
export function pageMetadata({
  title,
  description,
  path,
  eyebrow,
  type = "website",
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  eyebrow?: string;
  type?: "website" | "article";
  noIndex?: boolean;
}): Metadata {
  const og = `/og?${new URLSearchParams({ title, ...(eyebrow ? { eyebrow } : {}) }).toString()}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      url: path,
      title: `${title} | ${brand.name}`,
      description,
      siteName: brand.name,
      locale: "en_NG",
      images: [{ url: og, width: 1200, height: 630, alt: `${title} | ${brand.name}` }],
    },
    twitter: { card: "summary_large_image", images: [og] },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}
