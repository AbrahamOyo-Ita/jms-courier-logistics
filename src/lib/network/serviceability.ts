import type { City, Country, Route } from "./types";

/**
 * Serviceability (A5 rule 1): a booking or quote must match an active route
 * (origin city → destination city → tier). Pure functions over a network snapshot.
 */

export type NetworkSnapshot = { countries: Country[]; cities: City[]; routes: Route[] };

export function activeRoutes(net: NetworkSnapshot): Route[] {
  return net.routes.filter((r) => r.isActive);
}

/** Cities that have at least one active outbound route. */
export function originCities(net: NetworkSnapshot): City[] {
  const ids = new Set(activeRoutes(net).map((r) => r.originCityId));
  return net.cities.filter((c) => ids.has(c.id));
}

/** Destinations reachable from `originCityId` by any active route. */
export function destinationsFrom(net: NetworkSnapshot, originCityId: string): City[] {
  const ids = new Set(
    activeRoutes(net)
      .filter((r) => r.originCityId === originCityId)
      .map((r) => r.destinationCityId),
  );
  return net.cities.filter((c) => ids.has(c.id));
}

export function routesBetween(net: NetworkSnapshot, originCityId: string, destinationCityId: string): Route[] {
  return activeRoutes(net).filter((r) => r.originCityId === originCityId && r.destinationCityId === destinationCityId);
}

export function isServiceable(net: NetworkSnapshot, originCityId: string, destinationCityId: string): boolean {
  return routesBetween(net, originCityId, destinationCityId).length > 0;
}

/** ISO 3166-2 regions with at least one active route touching them (for the coverage map). */
export function activeRegionIsos(net: NetworkSnapshot): Set<string> {
  const byId = new Map(net.cities.map((c) => [c.id, c]));
  const out = new Set<string>();
  for (const r of activeRoutes(net)) {
    const o = byId.get(r.originCityId);
    const d = byId.get(r.destinationCityId);
    if (o) out.add(o.regionIso);
    if (d) out.add(d.regionIso);
  }
  return out;
}

/** Distinct city pairs with their tiers, for route lists. */
export function routePairs(net: NetworkSnapshot) {
  const byId = new Map(net.cities.map((c) => [c.id, c]));
  const pairs = new Map<string, { origin: City; destination: City; routes: Route[] }>();
  for (const r of activeRoutes(net)) {
    const key = `${r.originCityId}→${r.destinationCityId}`;
    const origin = byId.get(r.originCityId);
    const destination = byId.get(r.destinationCityId);
    if (!origin || !destination) continue;
    const entry = pairs.get(key) ?? { origin, destination, routes: [] };
    entry.routes.push(r);
    pairs.set(key, entry);
  }
  return [...pairs.values()];
}

/** Min/max transit days per tier across active routes ("typical transit window"). */
export function transitWindowByTier(net: NetworkSnapshot) {
  const out = new Map<Route["tier"], { min: number; max: number; placeholder: boolean }>();
  for (const r of activeRoutes(net)) {
    const cur = out.get(r.tier);
    out.set(r.tier, {
      min: Math.min(cur?.min ?? Infinity, r.transitDaysMin),
      max: Math.max(cur?.max ?? 0, r.transitDaysMax),
      placeholder: (cur?.placeholder ?? false) || r.placeholder,
    });
  }
  return out;
}

export function formatTransit(min: number, max: number): string {
  if (max === 0) return "Same day";
  if (min === 0) return `Same day to ${max} day${max === 1 ? "" : "s"}`;
  if (min === max) return `${min} day${min === 1 ? "" : "s"}`;
  return `${min}–${max} days`;
}
