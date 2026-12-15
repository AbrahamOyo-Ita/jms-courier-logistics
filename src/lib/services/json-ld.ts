import { brand } from "@/lib/config/brand";

/** schema.org Service for a service page; the provider points at the site Organization. */
export function serviceJsonLd(
  siteUrl: string,
  s: { slug: string; name: string; meta: { description: string } },
  areaServed: string[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${siteUrl}/services/${s.slug}#service`,
    name: `${s.name} by ${brand.shortName}`,
    serviceType: s.name,
    description: s.meta.description,
    url: `${siteUrl}/services/${s.slug}`,
    provider: { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: brand.name },
    ...(areaServed.length ? { areaServed } : {}),
  };
}
