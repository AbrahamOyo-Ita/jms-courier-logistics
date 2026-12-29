import { SERVICE_SLUGS } from "@/content/services/types";

type SitemapPath = { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" | "yearly" };

/** Public URLs built by the services group (/services, /services/[slug], /ship, /pricing). */
export function servicesPaths(): SitemapPath[] {
  return [
    { path: "/services", priority: 0.9, changeFrequency: "weekly" },
    ...SERVICE_SLUGS.map((slug) => ({ path: `/services/${slug}`, priority: 0.8, changeFrequency: "weekly" as const })),
    { path: "/services/passenger-transport", priority: 0.8, changeFrequency: "weekly" },
    { path: "/ship", priority: 0.9, changeFrequency: "weekly" },
    { path: "/pricing", priority: 0.8, changeFrequency: "weekly" },
  ];
}
