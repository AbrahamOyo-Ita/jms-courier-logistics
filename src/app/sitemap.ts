import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/config/brand";
import { marketingPaths } from "@/lib/marketing/sitemap";
import { getJobOpenings, getLatestPosts } from "@/server/content/repository";
import { getOffices } from "@/server/network/repository";

/** New jobs and articles reach Google without a new deployment. */
export const revalidate = 3600;

/** Every live public page (src/lib/marketing/sitemap). Portals and tracking results are excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [offices, roles, posts] = await Promise.all([getOffices(), getJobOpenings(), getLatestPosts(500)]);
  return marketingPaths(process.env, offices, { roles, posts }).map((e) => ({
    url: `${base}${e.path === "/" ? "/" : e.path}`,
    changeFrequency: e.changeFrequency,
    priority: e.priority,
    ...(e.lastModified ? { lastModified: e.lastModified } : {}),
  }));
}
