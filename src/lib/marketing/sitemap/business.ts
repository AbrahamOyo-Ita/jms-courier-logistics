/** Public URLs built by the business and partners group (Phase 1B), for src/app/sitemap.ts. */
export function businessPaths(): {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
}[] {
  return [
    { path: "/business", priority: 0.8, changeFrequency: "monthly" },
    { path: "/business/developers", priority: 0.6, changeFrequency: "monthly" },
    { path: "/business/developers/reference", priority: 0.5, changeFrequency: "monthly" },
    { path: "/partners", priority: 0.7, changeFrequency: "monthly" },
    { path: "/partners/riders", priority: 0.7, changeFrequency: "monthly" },
    { path: "/partners/couriers", priority: 0.7, changeFrequency: "monthly" },
  ];
}
