import { SEO_DESCRIPTION, SEO_TITLE } from "./page-keys";
import type { TextPage } from "./page-catalog";

export type SearchIssue = { key: string; label: string; title: string; description: string; issues: string[] };

/** Pages whose Google title or description is missing, cut off, thin or the same as another page's. */
export function searchIssues(
  pages: TextPage[],
  saved: { page: string; original: string; value: string }[],
): SearchIssue[] {
  const edit = (page: string, original: string) =>
    saved.find((s) => s.page === page && s.original === original)?.value.trim();
  const rows = pages
    .filter((p) => p.seo)
    .map((p) => ({
      key: p.key,
      label: p.label,
      title: edit(p.key, SEO_TITLE) || p.seo!.title,
      description: edit(p.key, SEO_DESCRIPTION) || p.seo!.description,
    }));
  const times = (pick: "title" | "description", v: string) => rows.filter((r) => r[pick] === v).length;
  return rows
    .map((r) => ({
      ...r,
      issues: [
        r.title.length > 60 ? `Title is ${r.title.length} characters; Google cuts it near 60` : "",
        !r.description
          ? "No description"
          : r.description.length > 165
            ? `Description is ${r.description.length} characters; Google cuts it near 160`
            : r.description.length < 60
              ? "Description is very short"
              : "",
        times("title", r.title) > 1 ? "Another page has the same title" : "",
        r.description && times("description", r.description) > 1 ? "Another page has the same description" : "",
      ].filter(Boolean),
    }))
    .filter((r) => r.issues.length);
}
