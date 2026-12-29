import { brand, isPlaceholder } from "@/lib/config/brand";
import type { City, Office } from "@/lib/network/types";

/** Helpers for office pages (/network, /network/offices/[slug], /contact). */

export const OFFICE_KIND_LABEL: Record<Office["kind"], string> = {
  head_office: "Office",
  hub: "Hub",
  drop_off: "Drop-off point",
};

export function directionsUrl(office: Pick<Office, "address">): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(office.address)}`;
}

export function mapSearchUrl(office: Pick<Office, "address">): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.address)}`;
}

/**
 * LocalBusiness JSON-LD for any office. Only confirmed facts are emitted: hours that are
 * still null and approximate coordinates are left out, like src/lib/seo/json-ld.ts does.
 */
export function officeLocalBusinessJsonLd(siteUrl: string, office: Office, city: City | undefined) {
  const url = `${siteUrl}/network/offices/${office.slug}`;
  const street = office.address.split(",")[0]?.trim() || office.address;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${url}#office`,
    name: `${brand.name}, ${office.name.replace(/^JMS\s+/, "")}`,
    parentOrganization: { "@id": `${siteUrl}/#organization` },
    url,
    image: `${siteUrl}/icons/icon-512.png`,
    address: {
      "@type": "PostalAddress",
      streetAddress: street,
      addressLocality: city?.name,
      addressRegion: city ? `${city.region}${city.countryCode === "NG" ? " State" : ""}` : undefined,
      addressCountry: city?.countryCode,
    },
    telephone: isPlaceholder(brand.contact.phone) ? undefined : brand.contact.phone,
    email: isPlaceholder(brand.contact.email) ? undefined : brand.contact.email,
    areaServed: ["Nigeria", "Ghana", "International"],
    geo: office.approximateLocation
      ? undefined
      : { "@type": "GeoCoordinates", latitude: office.lat, longitude: office.lng },
    openingHours: office.hours ?? undefined,
  };
  return JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
}
