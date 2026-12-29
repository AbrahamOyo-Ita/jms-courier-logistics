import type { ProhibitedItem, Severity } from "./prohibited-items";
import { normaliseDescription } from "./screen";

export type SeverityFilter = Severity | "all";

/**
 * Filters the public prohibited items table: active rows only, optional severity, and a
 * free-text query matched (as a substring, after normalising) against the category,
 * examples, keywords and note. Restricted rows keep their list order after prohibited.
 */
export function filterProhibitedItems(
  list: readonly ProhibitedItem[],
  { query = "", severity = "all" }: { query?: string; severity?: SeverityFilter },
): ProhibitedItem[] {
  const q = normaliseDescription(query);
  return list
    .filter((item) => item.isActive)
    .filter((item) => severity === "all" || item.severity === severity)
    .filter((item) => {
      if (!q) return true;
      const text = normaliseDescription([item.category, item.note, ...item.items, ...item.keywords].join(" "));
      return text.includes(q);
    })
    .sort((a, b) => (a.severity === b.severity ? a.sortOrder - b.sortOrder : a.severity === "prohibited" ? -1 : 1));
}
