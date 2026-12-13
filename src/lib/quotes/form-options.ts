import { destinationsFrom, originCities, type NetworkSnapshot } from "@/lib/network/serviceability";

/**
 * The serviceable choices for the quote form, computed on the server and sent to the
 * client as plain data. Only cities with an active route appear (A5 rule 1).
 */
export type QuoteFormOptions = {
  countries: { code: string; name: string }[];
  cities: { id: string; name: string; countryCode: string; region: string }[];
  /** originCityId → serviceable destination city ids. */
  destinations: Record<string, string[]>;
  originIds: string[];
};

export function quoteFormOptions(net: NetworkSnapshot): QuoteFormOptions {
  const origins = originCities(net);
  const destinations: Record<string, string[]> = {};
  const used = new Set<string>();
  for (const o of origins) {
    used.add(o.id);
    destinations[o.id] = destinationsFrom(net, o.id).map((d) => {
      used.add(d.id);
      return d.id;
    });
  }
  const cities = net.cities
    .filter((c) => used.has(c.id))
    .map(({ id, name, countryCode, region }) => ({ id, name, countryCode, region }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const countryCodes = new Set(cities.map((c) => c.countryCode));
  return {
    countries: net.countries.filter((c) => countryCodes.has(c.code)).map(({ code, name }) => ({ code, name })),
    cities,
    destinations,
    originIds: origins.map((o) => o.id),
  };
}

/** Origin countries and cities offered in the form. */
export function originChoices(o: QuoteFormOptions, countryCode?: string) {
  const cities = o.cities.filter((c) => o.originIds.includes(c.id));
  return {
    countries: o.countries.filter((k) => cities.some((c) => c.countryCode === k.code)),
    cities: countryCode ? cities.filter((c) => c.countryCode === countryCode) : cities,
  };
}

/** Destination countries and cities reachable from the chosen origin city. */
export function destinationChoices(o: QuoteFormOptions, originCityId: string | undefined, countryCode?: string) {
  const ids = originCityId ? (o.destinations[originCityId] ?? []) : [];
  const cities = o.cities.filter((c) => ids.includes(c.id));
  return {
    countries: o.countries.filter((k) => cities.some((c) => c.countryCode === k.code)),
    cities: countryCode ? cities.filter((c) => c.countryCode === countryCode) : cities,
  };
}
