import { brand, isPlaceholder } from "@/lib/config/brand";
import type { Faq } from "@/lib/content/schema";

/**
 * schema.org JSON-LD builders (A6). Only confirmed facts are emitted: placeholder
 * contact details, hours and approximate coordinates are left out rather than
 * published to search engines.
 */

type Thing = Record<string, unknown>;

const address = () => ({
  "@type": "PostalAddress",
  streetAddress: brand.headOffice.street,
  addressLocality: brand.headOffice.city,
  addressRegion: brand.headOffice.region,
  addressCountry: brand.headOffice.countryCode,
});

function confirmed(value: string): string | undefined {
  return isPlaceholder(value) ? undefined : value;
}

/** Removes undefined keys so the output stays clean. */
function prune(obj: Thing): Thing {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

export function organizationJsonLd(siteUrl: string, sameAs: string[] = []): Thing {
  return prune({
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: brand.name,
    alternateName: brand.shortName,
    url: siteUrl,
    logo: `${siteUrl}/icons/icon-512.png`,
    slogan: brand.tagline,
    address: address(),
    email: confirmed(brand.contact.email),
    telephone: confirmed(brand.contact.phone),
    sameAs: sameAs.length ? sameAs : undefined,
  });
}

/** The name Google shows above the site's results. */
export function webSiteJsonLd(siteUrl: string): Thing {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: brand.name,
    alternateName: [brand.shortName, "JMS Logistics"],
    url: `${siteUrl}/`,
    inLanguage: "en-NG",
    publisher: { "@id": `${siteUrl}/#organization` },
  };
}

export function localBusinessJsonLd(siteUrl: string): Thing {
  return prune({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${siteUrl}/network/offices/calabar#office`,
    name: `${brand.name}, Calabar office`,
    parentOrganization: { "@id": `${siteUrl}/#organization` },
    url: `${siteUrl}/network/offices/calabar`,
    image: `${siteUrl}/icons/icon-512.png`,
    address: address(),
    telephone: confirmed(brand.contact.phone),
    email: confirmed(brand.contact.email),
    areaServed: ["Nigeria", "Ghana", "International"],
  });
}

export function faqPageJsonLd(faqs: Pick<Faq, "question" | "answer">[]): Thing {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

/** Safe for a <script type="application/ld+json"> body: `<` cannot close the tag. */
export function serializeJsonLd(data: Thing | Thing[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export type Crumb = { name: string; href: string };

/** BreadcrumbList for a page; `crumbs` excludes Home, which is always first. */
export function breadcrumbJsonLd(siteUrl: string, crumbs: Crumb[]): Thing {
  const all = [{ name: "Home", href: "/" }, ...crumbs];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: `${siteUrl}${c.href === "/" ? "" : c.href}`,
    })),
  };
}

export function articleJsonLd(
  siteUrl: string,
  a: { title: string; description: string; path: string; image: string; publishedAt: string; updatedAt?: string },
): Thing {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.description,
    mainEntityOfPage: `${siteUrl}${a.path}`,
    image: a.image.startsWith("http") ? a.image : `${siteUrl}${a.image}`,
    datePublished: a.publishedAt,
    dateModified: a.updatedAt ?? a.publishedAt,
    author: { "@id": `${siteUrl}/#organization` },
    publisher: { "@id": `${siteUrl}/#organization` },
  };
}
