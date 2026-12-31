import type { JobOpening } from "@/lib/content/schema";
import { brand, isPlaceholder } from "@/lib/config/brand";

/**
 * Careers helpers. Until JMS has an applicant tracking system, applications go by email
 * with the role in the subject: to the job's own address, or to the main JMS one.
 */

export function careersRoleHref(slug: string): string {
  return `/careers/${slug}`;
}

export function applyMailto(role?: Pick<JobOpening, "title">, email: string = brand.contact.email): string {
  const subject = role ? `Application: ${role.title}` : "Application: general (no current role)";
  const body = role
    ? `Hello JMS,\n\nI would like to apply for the ${role.title} role. My CV is attached.\n\nName:\nPhone:\nWhere I am based:\n`
    : `Hello JMS,\n\nI would like to be considered for future roles. My CV is attached.\n\nName:\nPhone:\nWhere I am based:\nThe kind of role I am looking for:\n`;
  return `mailto:${email}?${new URLSearchParams({ subject, body }).toString().replace(/\+/g, "%20")}`;
}

const EMPLOYMENT_TYPES: Record<string, string> = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACTOR",
  contractor: "CONTRACTOR",
  temporary: "TEMPORARY",
  internship: "INTERN",
  intern: "INTERN",
};

export const WORK_MODES: Record<JobOpening["workMode"], string> = {
  on_site: "At a JMS location",
  hybrid: "Partly from home",
  remote: "From home",
};

const list = (title: string, items: string[]) =>
  items.length ? `<h3>${title}</h3><ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : "";

/**
 * schema.org JobPosting for a real (non-placeholder) role, or null. Roles with a
 * placeholder location are skipped too: Google rejects postings without a real place.
 */
export function jobPostingJsonLd(siteUrl: string, job: JobOpening): Record<string, unknown> | null {
  if (job.placeholder || isPlaceholder(job.location)) return null;
  const country = job.countryCode ?? brand.headOffice.countryCode;
  const employmentType = EMPLOYMENT_TYPES[job.employmentType.trim().toLowerCase()];
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: [
      `<p>${escapeHtml(job.summary)}</p>`,
      list("Responsibilities", job.responsibilities),
      list("Requirements", job.requirements),
      job.salary ? `<p>Pay: ${escapeHtml(job.salary)}</p>` : "",
      list("Benefits", job.benefits),
    ].join(""),
    identifier: { "@type": "PropertyValue", name: brand.name, value: job.slug },
    datePosted: job.postedAt,
    ...(job.closesAt ? { validThrough: `${job.closesAt}T23:59:59+01:00` } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(job.openings > 1 ? { totalJobOpenings: job.openings } : {}),
    hiringOrganization: {
      "@type": "Organization",
      name: brand.name,
      sameAs: brand.website,
      "@id": `${siteUrl}/#organization`,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.city || job.location,
        addressCountry: country,
      },
    },
    // Google lists a job as remote only when it is remote all the time.
    ...(job.workMode === "remote"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: country } }
      : {}),
    url: `${siteUrl}${careersRoleHref(job.slug)}`,
    directApply: false,
  };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
