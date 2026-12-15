import type { JobOpening } from "@/lib/content/schema";
import { brand, isPlaceholder } from "@/lib/config/brand";

/**
 * Careers helpers. Until JMS has an applicant tracking system, applications go by email
 * to brand.contact.email with the role in the subject.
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

/**
 * schema.org JobPosting for a real (non-placeholder) role, or null. Roles with a
 * placeholder location are skipped too: Google rejects postings without a real place.
 */
export function jobPostingJsonLd(siteUrl: string, job: JobOpening): Record<string, unknown> | null {
  if (job.placeholder || isPlaceholder(job.location)) return null;
  const employmentType = EMPLOYMENT_TYPES[job.employmentType.trim().toLowerCase()];
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: [
      `<p>${escapeHtml(job.summary)}</p>`,
      `<h3>Responsibilities</h3><ul>${job.responsibilities.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>`,
      `<h3>Requirements</h3><ul>${job.requirements.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>`,
    ].join(""),
    datePosted: job.postedAt,
    ...(employmentType ? { employmentType } : {}),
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
        addressLocality: job.location,
        addressCountry: brand.headOffice.countryCode,
      },
    },
    url: `${siteUrl}${careersRoleHref(job.slug)}`,
    directApply: false,
  };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
