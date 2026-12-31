import "server-only";

import { cache } from "react";
import { showPlaceholders } from "@/lib/content/visibility";
import { supabaseEnv } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { CITIES, COUNTRIES, OFFICES, ROUTES } from "@/lib/network/seed";
import {
  buildLiveMap,
  corridorsFrom,
  DEFAULT_LIVE_MAP,
  liveMapConfigSchema,
  type LiveMapConfig,
  type LiveMapModel,
  type MapNetwork,
} from "@/lib/network/live-map";
import type { NetworkSnapshot } from "@/lib/network/serviceability";
import type { Corridor, Office, Route } from "@/lib/network/types";

type Loaded = { net: NetworkSnapshot; map: MapNetwork };

/**
 * The network from the database: countries, cities, active routes and their published
 * rate cards. Without a database it is the typed seed.
 *
 * `net` holds only routes with an approved price: those can be quoted and booked. `map`
 * holds every active route. In local and preview builds (showPlaceholders) a route with no
 * approved price borrows the seed's sample rate, so the quote form can be tried before
 * JMS has signed its rates off. Production never does.
 */
const loadNetwork = cache(async (): Promise<Loaded> => {
  const env = supabaseEnv();
  const seed = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
  if (!env) return { net: seed, map: seed };
  const db = createPublicClient(env);
  const [countriesResult, citiesResult, routesResult, ratesResult] = await Promise.all([
    db.from("countries").select("code,name,currency"),
    db.from("cities").select("id,name,country_code,region_id,lat,lng,regions(name)"),
    db
      .from("routes")
      .select(
        "id,origin_city_id,destination_city_id,service_tier,is_active,transit_days_min,transit_days_max,requires_customs",
      )
      .eq("is_active", true),
    db
      .from("rate_cards")
      .select("*")
      .eq("is_published", true)
      .eq("placeholder", false)
      .order("version", { ascending: false }),
  ]);
  const failed = countriesResult.error ?? citiesResult.error ?? routesResult.error ?? ratesResult.error;
  if (failed) {
    console.error(JSON.stringify({ level: "error", msg: "network_unreachable", err: failed.message }));
    // Sample rates must never reach the public: with the database down there is nothing to sell.
    const routes = showPlaceholders() ? ROUTES : [];
    return { net: { countries: COUNTRIES, cities: CITIES, routes }, map: { cities: CITIES, routes } };
  }
  const countries = (countriesResult.data ?? []).map((c) => ({
    code: c.code,
    name: c.name,
    currency: c.currency,
  })) as NetworkSnapshot["countries"];
  const cities = (citiesResult.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    countryCode: c.country_code,
    regionIso: c.region_id ?? "",
    region: (c.regions as unknown as { name: string } | null)?.name ?? "",
    lat: c.lat ?? 0,
    lng: c.lng ?? 0,
  })) as NetworkSnapshot["cities"];
  // The newest version in force now. Checked here, not in the query: a query with the time in it
  // is never the same twice, so its answer could not be reused (lib/supabase/public.ts).
  const now = new Date();
  const inForce = (r: { effective_from: string; effective_to: string | null }) =>
    new Date(r.effective_from) <= now && (!r.effective_to || new Date(r.effective_to) > now);
  const rates = new Map<string, NonNullable<typeof ratesResult.data>[number]>();
  for (const rate of ratesResult.data ?? [])
    if (!rates.has(rate.route_id) && inForce(rate)) rates.set(rate.route_id, rate);
  const samples = showPlaceholders() ? new Map(ROUTES.map((r) => [r.id, r.rateCard])) : null;

  const routes: Route[] = [];
  const active: MapNetwork["routes"] = [];
  for (const r of routesResult.data ?? []) {
    const rate = rates.get(r.id);
    const rateCard: Route["rateCard"] | undefined = rate
      ? {
          currency: rate.currency,
          basis: rate.basis,
          baseRate: Number(rate.base_rate),
          perUnitRate: Number(rate.per_unit_rate),
          routeRateMultiplierBps: rate.route_rate_multiplier_bps,
          volumetricDivisor: rate.volumetric_divisor,
          fuelSurchargeBps: rate.fuel_surcharge_bps,
          customsHandlingFee: Number(rate.customs_handling_fee),
          marginBps: rate.margin_bps,
          minCharge: Number(rate.min_charge),
        }
      : samples?.get(r.id);
    const base = {
      originCityId: r.origin_city_id as string,
      destinationCityId: r.destination_city_id as string,
      tier: r.service_tier as Route["tier"],
      isActive: r.is_active as boolean,
    };
    active.push({ ...base, priced: Boolean(rateCard) });
    if (rateCard)
      routes.push({
        ...base,
        id: r.id,
        transitDaysMin: r.transit_days_min,
        transitDaysMax: r.transit_days_max,
        requiresCustoms: r.requires_customs,
        placeholder: !rate,
        rateCard,
      });
  }
  return { net: { countries, cities, routes }, map: { cities, routes: active } };
});

/** Routes that can be quoted and booked. Callers must not import the seed directly. */
export const getNetwork = async (): Promise<NetworkSnapshot> => (await loadNetwork()).net;

/**
 * Active offices, as staff maintain them in /admin/settings/offices. Falls back to the
 * typed seed when Supabase is not configured, unreachable or still empty.
 */
export async function getOffices(): Promise<Office[]> {
  const env = supabaseEnv();
  if (!env) return OFFICES;
  const db = createPublicClient(env);
  const { data, error } = await db
    .from("offices")
    .select("id,slug,name,kind,city_id,address,lat,lng,hours,approximate_location")
    .eq("is_active", true)
    .order("name");
  if (error || !data?.length) return OFFICES;
  return data.map((o) => ({
    id: o.id,
    slug: o.slug,
    name: o.name,
    kind: o.kind,
    cityId: o.city_id,
    address: o.address,
    lat: o.lat ?? 0,
    lng: o.lng ?? 0,
    hours: o.hours ?? null,
    approximateLocation: o.approximate_location || o.lat == null || o.lng == null,
  })) as Office[];
}

/** What staff have saved at /admin/live-map, or the built-in map until they do. */
export const getLiveMapConfig = cache(async (): Promise<LiveMapConfig> => {
  const env = supabaseEnv();
  if (!env) return DEFAULT_LIVE_MAP;
  const db = createPublicClient(env);
  const { data, error } = await db.from("live_map_settings").select("config").eq("id", "site").maybeSingle();
  // No row yet, or a database without the live map migration.
  if (error || !data) return DEFAULT_LIVE_MAP;
  const parsed = liveMapConfigSchema.safeParse(data.config);
  if (parsed.success) return parsed.data;
  console.error(
    JSON.stringify({ level: "error", msg: "live_map_config_invalid", issues: parsed.error.issues.slice(0, 3) }),
  );
  return DEFAULT_LIVE_MAP;
});

/** Every active route, priced or not: what staff arrange at /admin/live-map. */
export const getMapNetwork = async (): Promise<MapNetwork> => (await loadNetwork()).map;

/** The map on the public site: bookable routes plus what staff added. */
export const getLiveMap = cache(async (): Promise<LiveMapModel> => {
  const [{ map }, config] = await Promise.all([loadNetwork(), getLiveMapConfig()]);
  return buildLiveMap(map, config);
});

export async function getCorridors(): Promise<Corridor[]> {
  return corridorsFrom(await getLiveMap());
}
