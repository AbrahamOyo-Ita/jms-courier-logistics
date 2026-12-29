import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/config/brand";
import { marketingPaths } from "@/lib/marketing/sitemap";
import { getOffices } from "@/server/network/repository";

/** Every live public page (src/lib/marketing/sitemap). Portals and tracking results are excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  return marketingPaths(process.env, await getOffices()).map((e) => ({
    url: `${base}${e.path === "/" ? "/" : e.path}`,
    changeFrequency: e.changeFrequency,
    priority: e.priority,
  }));
}
