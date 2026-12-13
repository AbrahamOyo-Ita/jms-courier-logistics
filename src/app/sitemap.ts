import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/config/brand";

/**
 * Public pages that exist today. Phase 1B adds the remaining marketing pages, blog
 * posts and help articles as they are built (only live URLs belong here).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [{ url: `${base}/`, changeFrequency: "weekly", priority: 1 }];
}
