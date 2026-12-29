import type { Stat } from "./schema";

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

/** Once JMS has added real items to a list, the stand-ins for it are no longer shown. */
export function preferReal<T extends { placeholder: boolean }>(rows: T[]): T[] {
  return rows.some((r) => !r.placeholder) ? rows.filter((r) => !r.placeholder) : rows;
}

/**
 * A self-counting stat: JMS's figure (deliveries before the platform) plus every
 * shipment delivered on the platform since. With no figure yet and deliveries on the
 * platform, the live count alone is shown, so the placeholder clears by itself.
 */
export function withLiveCount(stat: Stat, delivered: number | null): Stat {
  if (stat.autoSource !== "delivered_shipments" || delivered === null) return stat;
  const baseText = stat.placeholder ? "" : stat.value;
  const digits = baseText.replace(/[^0-9]/g, "");
  const baseline = digits ? Number(digits) : 0;
  if (stat.placeholder && delivered === 0) return stat;
  const suffix = /\+\s*$/.test(baseText) ? "+" : "";
  return { ...stat, value: `${(baseline + delivered).toLocaleString("en-GB")}${suffix}`, placeholder: false };
}

