import { OFFICES } from "@/lib/network/seed";
import type { Office } from "@/lib/network/types";

/**
 * Sitemap entries for the network group: /track, /network, /contact and each office.
 * Individual tracking result pages are noindex and never listed.
 * Pass the live office list (getOffices()); the seed is the default for tests.
 */
export function networkPaths(offices: Pick<Office, "slug">[] = OFFICES): {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
}[] {
  return [
    { path: "/track", priority: 0.9, changeFrequency: "monthly" },
    { path: "/network", priority: 0.8, changeFrequency: "weekly" },
    { path: "/contact", priority: 0.7, changeFrequency: "monthly" },
    ...offices.map((o) => ({
      path: `/network/offices/${o.slug}`,
      priority: 0.6,
      changeFrequency: "monthly" as const,
    })),
  ];
}
