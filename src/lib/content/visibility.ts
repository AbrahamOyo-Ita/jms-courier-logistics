import type { Stat } from "./schema";

/**
 * Sample content (a sample figure, sample rates, draft articles) fills local and preview
 * builds (SHOW_PLACEHOLDER_CONTENT=true) so the design can be judged. It carries no label,
 * so it must never reach the public: production leaves it out until staff enter the real
 * thing (CLAUDE.md §A5 rule 12). Sample reviews, people, jobs and partner logos are never
 * shown anywhere, because nobody should mistake one for a real person or company.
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

/** The figure the site is designed around until JMS enters its own (local and preview builds only). */
const SAMPLE_FIGURES: Record<string, string> = { "parcels-delivered": "1,007" };

/** Gives an unconfirmed stat its sample figure; drops it when there is none. */
export function withSampleFigures(rows: Stat[]): Stat[] {
  return rows.flatMap((s) => {
    if (!s.placeholder) return [s];
    const value = SAMPLE_FIGURES[s.id];
    return value ? [{ ...s, value }] : [];
  });
}
