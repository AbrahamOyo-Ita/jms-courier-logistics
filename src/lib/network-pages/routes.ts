import { calculatePrice, formatMoney } from "@/lib/pricing/engine";
import { activeRoutes, formatTransit, type NetworkSnapshot } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META, type ServiceTier, type TransportMode } from "@/lib/network/types";

/**
 * Serialisable rows for the /network active routes table. Built on the server from
 * getNetwork() so the client never sees rate cards, only the figures we show.
 */

/** Reference parcel for the "sample price" column: 1 kg, 20 × 20 × 10 cm. */
export const SAMPLE_PARCEL = { actualKg: 1, lengthCm: 20, widthCm: 20, heightCm: 10 } as const;

export type RouteRow = {
  id: string;
  originCityId: string;
  originCity: string;
  originCountry: string;
  originCountryName: string;
  destinationCityId: string;
  destinationCity: string;
  destinationCountry: string;
  destinationCountryName: string;
  tier: ServiceTier;
  tierLabel: string;
  mode: TransportMode;
  transit: string;
  transitDaysMin: number;
  international: boolean;
  requiresCustoms: boolean;
  /** Formatted price for SAMPLE_PARCEL, or null when the tier is priced by volume. */
  samplePrice: string | null;
  /** Rates and transit are seeded values awaiting JMS sign-off. */
  placeholder: boolean;
};

export function buildRouteRows(net: NetworkSnapshot): RouteRow[] {
  const cities = new Map(net.cities.map((c) => [c.id, c]));
  const countries = new Map(net.countries.map((c) => [c.code, c.name]));
  const rows: RouteRow[] = [];
  for (const r of activeRoutes(net)) {
    const o = cities.get(r.originCityId);
    const d = cities.get(r.destinationCityId);
    if (!o || !d) continue;
    const international = o.countryCode !== d.countryCode;
    let samplePrice: string | null = null;
    if (r.rateCard.basis === "weight") {
      const price = calculatePrice({ card: r.rateCard, parcels: [{ ...SAMPLE_PARCEL }], international });
      samplePrice = formatMoney(price.total, price.currency, { compact: true });
    }
    rows.push({
      id: r.id,
      originCityId: o.id,
      originCity: o.name,
      originCountry: o.countryCode,
      originCountryName: countries.get(o.countryCode) ?? o.countryCode,
      destinationCityId: d.id,
      destinationCity: d.name,
      destinationCountry: d.countryCode,
      destinationCountryName: countries.get(d.countryCode) ?? d.countryCode,
      tier: r.tier,
      tierLabel: TIER_META[r.tier].label,
      mode: TIER_META[r.tier].mode,
      transit: formatTransit(r.transitDaysMin, r.transitDaysMax),
      transitDaysMin: r.transitDaysMin,
      international,
      requiresCustoms: r.requiresCustoms,
      samplePrice,
      placeholder: r.placeholder,
    });
  }
  return rows.sort(
    (a, b) =>
      Number(b.international) - Number(a.international) ||
      a.originCity.localeCompare(b.originCity) ||
      a.destinationCity.localeCompare(b.destinationCity) ||
      SERVICE_TIERS.indexOf(a.tier) - SERVICE_TIERS.indexOf(b.tier),
  );
}

export type RouteFilters = {
  originCountry: string;
  originCity: string;
  destination: string;
  tier: string;
};

export const EMPTY_FILTERS: RouteFilters = { originCountry: "", originCity: "", destination: "", tier: "" };

/** Empty string means "any". `destination` is a city id. */
export function filterRouteRows(rows: readonly RouteRow[], f: RouteFilters): RouteRow[] {
  return rows.filter(
    (r) =>
      (!f.originCountry || r.originCountry === f.originCountry) &&
      (!f.originCity || r.originCityId === f.originCity) &&
      (!f.destination || r.destinationCityId === f.destination) &&
      (!f.tier || r.tier === f.tier),
  );
}

type Option = { value: string; label: string };

function uniq(entries: Iterable<[string, string]>): Option[] {
  return [...new Map(entries)]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Filter choices. Each list only offers values that still match the other filters, so a
 * combination that returns nothing can't be built from the menus.
 */
export function routeFilterOptions(rows: readonly RouteRow[], f: RouteFilters) {
  const countryPool = filterRouteRows(rows, { ...f, originCountry: "", originCity: "" });
  const cityPool = filterRouteRows(rows, { ...f, originCity: "" });
  const destPool = filterRouteRows(rows, { ...f, destination: "" });
  const tierPool = filterRouteRows(rows, { ...f, tier: "" });
  return {
    originCountries: uniq(countryPool.map((r) => [r.originCountry, r.originCountryName])),
    originCities: uniq(cityPool.map((r) => [r.originCityId, r.originCity])),
    destinations: uniq(destPool.map((r) => [r.destinationCityId, `${r.destinationCity}, ${r.destinationCountryName}`])),
    tiers: SERVICE_TIERS.filter((t) => tierPool.some((r) => r.tier === t)).map((t) => ({
      value: t,
      label: TIER_META[t].label,
    })),
  };
}

/** Clears filters that no longer make sense after one changes (for example a city outside the chosen country). */
export function reconcileFilters(rows: readonly RouteRow[], f: RouteFilters): RouteFilters {
  const next = { ...f };
  if (next.originCity && next.originCountry) {
    const city = rows.find((r) => r.originCityId === next.originCity);
    if (city && city.originCountry !== next.originCountry) next.originCity = "";
  }
  return next;
}
