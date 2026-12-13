/**
 * Placeholder content (stand-in photos, sample reviews, unconfirmed figures) is shown
 * in development and in preview builds with SHOW_PLACEHOLDER_CONTENT=true, always
 * visibly labelled. In production it is hidden, so nothing unconfirmed reaches the
 * public as if it were real (CLAUDE.md §A5 rule 12).
 */
export function showPlaceholders(env: Record<string, string | undefined> = process.env): boolean {
  if (env.SHOW_PLACEHOLDER_CONTENT === "true") return true;
  if (env.SHOW_PLACEHOLDER_CONTENT === "false") return false;
  return env.NODE_ENV !== "production";
}

/** Keeps real rows always, and placeholder rows only when placeholders may be shown. */
export function visibleRows<T extends { placeholder: boolean }>(rows: readonly T[], allowPlaceholders: boolean): T[] {
  return rows.filter((r) => allowPlaceholders || !r.placeholder);
}
