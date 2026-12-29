import { brand } from "@/lib/config/brand";

/** Contact lines reused across the legal drafts. Only facts from brand config. */
export const office = `${brand.headOffice.street}, ${brand.headOffice.city}, ${brand.headOffice.region}, ${brand.headOffice.country}`;
export const contactLine = `Email ${brand.contact.email} or call ${brand.contact.phone}.`;
export const legalEntity = "[PLACEHOLDER: registered company name, RC number and registered address]";
