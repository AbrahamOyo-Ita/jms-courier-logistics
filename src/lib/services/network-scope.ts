import { activeRoutes, routePairs, type NetworkSnapshot } from "@/lib/network/serviceability";
import { SERVICE_TIERS, type CountryCode, type Route, type ServiceTier } from "@/lib/network/types";

/**
 * Which part of the network a marketing service page draws its routes from. Pure and
 * serialisable so it can live in CMS content.
 *
 * - `same_city`: local delivery (origin city = destination city).
 * - `domestic`: between different cities in one country.
 * - `tiers`: any active route on the listed tiers (air express, road freight, sea).
 * - `none`: the service has no routes or rate cards yet.
 */
export type NetworkScope =
  | { kind: "same_city" }
  | { kind: "domestic"; country: CountryCode }
  | { kind: "tiers"; tiers: ServiceTier[] }
  | { kind: "none" };

/** Active routes that belong to a service scope (A5 rule 1: only active routes count). */
export function routesForScope(net: NetworkSnapshot, scope: NetworkScope): Route[] {
  if (scope.kind === "none") return [];
  const city = new Map(net.cities.map((c) => [c.id, c]));
  return activeRoutes(net).filter((r) => {
    if (scope.kind === "same_city") return r.originCityId === r.destinationCityId;
    if (scope.kind === "tiers") return scope.tiers.includes(r.tier);
    const o = city.get(r.originCityId);
    const d = city.get(r.destinationCityId);
    return (
      !!o &&
      !!d &&
      r.originCityId !== r.destinationCityId &&
      o.countryCode === scope.country &&
      d.countryCode === scope.country
    );
  });
}

export type TransitCell = { tier: ServiceTier; min: number; max: number; placeholder: boolean };

export type TransitRow = {
  key: string;
  /** Row label, e.g. "Lagos → Accra" or "From Lagos". */
  label: string;
  /** Destination names when rows are grouped by origin. */
  destinations: string[];
  requiresCustoms: boolean;
  cells: TransitCell[];
};

function mergeCell(cur: TransitCell | undefined, r: Route): TransitCell {
  return {
    tier: r.tier,
    min: Math.min(cur?.min ?? Infinity, r.transitDaysMin),
    max: Math.max(cur?.max ?? 0, r.transitDaysMax),
    placeholder: (cur?.placeholder ?? false) || r.placeholder,
  };
}

const byTier = (a: TransitCell, b: TransitCell) => SERVICE_TIERS.indexOf(a.tier) - SERVICE_TIERS.indexOf(b.tier);

/**
 * Transit rows for a set of routes. Up to `maxPairs` city pairs are listed one per
 * row; larger networks (Nigeria domestic) are grouped by origin city with the
 * min–max window per tier across that city's destinations.
 */
export function transitRows(net: NetworkSnapshot, routes: Route[], maxPairs = 12): TransitRow[] {
  const pairs = routePairs({ ...net, routes });
  if (pairs.length <= maxPairs) {
    return pairs
      .map((p) => {
        const cells = new Map<ServiceTier, TransitCell>();
        for (const r of p.routes) cells.set(r.tier, mergeCell(cells.get(r.tier), r));
        return {
          key: `${p.origin.id}__${p.destination.id}`,
          label:
            p.origin.id === p.destination.id ? `Within ${p.origin.name}` : `${p.origin.name} → ${p.destination.name}`,
          destinations: [p.destination.name],
          requiresCustoms: p.routes.some((r) => r.requiresCustoms),
          cells: [...cells.values()].sort(byTier),
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  const groups = new Map<
    string,
    { name: string; destinations: Set<string>; customs: boolean; cells: Map<ServiceTier, TransitCell> }
  >();
  for (const p of pairs) {
    const g = groups.get(p.origin.id) ?? {
      name: p.origin.name,
      destinations: new Set<string>(),
      customs: false,
      cells: new Map<ServiceTier, TransitCell>(),
    };
    g.destinations.add(p.destination.name);
    for (const r of p.routes) {
      g.cells.set(r.tier, mergeCell(g.cells.get(r.tier), r));
      g.customs ||= r.requiresCustoms;
    }
    groups.set(p.origin.id, g);
  }
  return [...groups.entries()]
    .map(([id, g]) => ({
      key: id,
      label: `From ${g.name}`,
      destinations: [...g.destinations].sort((a, b) => a.localeCompare(b)),
      requiresCustoms: g.customs,
      cells: [...g.cells.values()].sort(byTier),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Tiers present in a set of routes, in canonical order. */
export function tiersIn(routes: Route[]): ServiceTier[] {
  const set = new Set(routes.map((r) => r.tier));
  return SERVICE_TIERS.filter((t) => set.has(t));
}
