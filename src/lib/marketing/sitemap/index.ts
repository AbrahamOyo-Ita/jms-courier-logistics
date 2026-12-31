import { businessPaths } from "./business";
import { editorialPaths } from "./editorial";
import { helpPaths } from "./help";
import type { BlogPostCard, JobOpening } from "@/lib/content/schema";
import type { Office } from "@/lib/network/types";

import { networkPaths } from "./network";
import { servicesPaths } from "./services";

export type SitemapEntry = {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  /** The day the page last changed, only where that day is known. */
  lastModified?: string;
};

/** Every public marketing URL, in a stable order with duplicates removed (first entry wins). */
export function marketingPaths(
  env: Record<string, string | undefined> = process.env,
  offices?: Pick<Office, "slug">[],
  live: { roles?: Pick<JobOpening, "slug" | "placeholder" | "isActive" | "postedAt">[]; posts?: BlogPostCard[] } = {},
): SitemapEntry[] {
  const all: SitemapEntry[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" },
    ...servicesPaths(),
    ...networkPaths(offices),
    ...businessPaths(),
    ...helpPaths(live.roles),
    ...editorialPaths(env, live.posts),
  ];
  const seen = new Set<string>();
  return all.filter((e) => (seen.has(e.path) ? false : (seen.add(e.path), true)));
}
