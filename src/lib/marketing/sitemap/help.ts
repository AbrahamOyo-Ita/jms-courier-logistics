import jobSeed from "@/content/seed/job-openings.json";
import { HELP_ARTICLES, HELP_CATEGORIES, articleHref } from "@/lib/help/articles";
import { careersRoleHref } from "@/lib/help/careers";
import { jobOpeningSchema } from "@/lib/content/schema";

type Entry = {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  lastModified?: string;
};

/**
 * Help centre, FAQ and careers URLs. Pass the open roles from getJobOpenings();
 * placeholder roles are never listed.
 */
export function helpPaths(
  roles: readonly { slug: string; placeholder: boolean; isActive: boolean; postedAt: string }[] = jobOpeningSchema
    .array()
    .parse(jobSeed),
): Entry[] {
  // Sample (placeholder) roles are noindex, so they never go in the sitemap.
  const visibleRoles = roles.filter((r) => r.isActive && !r.placeholder);
  return [
    { path: "/support", priority: 0.7, changeFrequency: "weekly" },
    ...HELP_CATEGORIES.map((c) => ({ path: `/support/${c.slug}`, priority: 0.5, changeFrequency: "monthly" as const })),
    ...HELP_ARTICLES.map((a) => ({
      path: articleHref(a),
      priority: 0.5,
      changeFrequency: "monthly" as const,
      lastModified: a.updatedAt,
    })),
    { path: "/faq", priority: 0.6, changeFrequency: "weekly" },
    { path: "/careers", priority: 0.5, changeFrequency: "weekly" },
    ...visibleRoles.map((r) => ({
      path: careersRoleHref(r.slug),
      priority: 0.6,
      changeFrequency: "weekly" as const,
      lastModified: r.postedAt.slice(0, 10),
    })),
  ];
}
