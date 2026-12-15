import { formatTransit } from "@/lib/network/serviceability";
import { TIER_META, type ServiceTier } from "@/lib/network/types";
import type { TransitRow } from "@/lib/services/network-scope";
import { PlaceholderBadge, SimpleTable } from "@/components/marketing/page/blocks";

/** Transit windows per route (or per origin city) and tier, straight from the active routes. */
export function TransitTable({ rows, tiers, caption }: { rows: TransitRow[]; tiers: ServiceTier[]; caption: string }) {
  const grouped = rows.some((r) => r.destinations.length > 1);
  const anyCustoms = rows.some((r) => r.requiresCustoms);
  const anyPlaceholder = rows.some((r) => r.cells.some((c) => c.placeholder));
  const columns = [
    grouped ? "Origin" : "Route",
    ...(grouped ? ["Destinations"] : []),
    ...tiers.map((t) => TIER_META[t].label),
    ...(anyCustoms ? ["Customs"] : []),
  ];
  return (
    <div className="flex flex-col gap-4">
      {anyPlaceholder ? (
        <PlaceholderBadge className="w-fit">[PLACEHOLDER transit times: awaiting JMS confirmation]</PlaceholderBadge>
      ) : null}
      <SimpleTable
        caption={caption}
        columns={columns}
        rows={rows.map((r) => ({
          key: r.key,
          cells: [
            r.label,
            ...(grouped ? [<span key="d">{r.destinations.join(", ")}</span>] : []),
            ...tiers.map((t) => {
              const c = r.cells.find((x) => x.tier === t);
              return c ? (
                <span key={t} className="font-mono text-slate-900">
                  {formatTransit(c.min, c.max)}
                </span>
              ) : (
                <span key={t}>Not offered</span>
              );
            }),
            ...(anyCustoms ? [r.requiresCustoms ? "Customs clearance required" : "None"] : []),
          ],
        }))}
      />
    </div>
  );
}
