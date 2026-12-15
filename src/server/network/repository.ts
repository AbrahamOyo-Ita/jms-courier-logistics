import "server-only";

import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { CITIES, COUNTRIES, CORRIDORS, OFFICES, ROUTES } from "@/lib/network/seed";
import type { NetworkSnapshot } from "@/lib/network/serviceability";
import type { Corridor, Office, Route } from "@/lib/network/types";

/**
 * Network data access. Until Phase 3 creates the routes/rate_cards tables, this
 * serves the typed seed. Callers must not import the seed directly.
 */
export async function getNetwork(): Promise<NetworkSnapshot> {
  const env = supabaseEnv();
  if (!env) return { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
  const db = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const [countriesResult, citiesResult, routesResult, ratesResult] = await Promise.all([
    db.from("countries").select("code,name,currency"),
    db.from("cities").select("id,name,country_code,region_id,lat,lng"),
    db.from("routes").select("id,origin_city_id,destination_city_id,service_tier,is_active,transit_days_min,transit_days_max,requires_customs").eq("is_active",true),
    db.from("rate_cards").select("*").eq("is_published",true).eq("placeholder",false)
      .lte("effective_from",new Date().toISOString()).order("version",{ascending:false}),
  ]);
  if (countriesResult.error || citiesResult.error || routesResult.error || ratesResult.error)
    return { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
  const countries = (countriesResult.data ?? []).map(c=>({ code: c.code, name: c.name, currency: c.currency })) as NetworkSnapshot["countries"];
  const cities = (citiesResult.data ?? []).map(c=>({ id:c.id,name:c.name,countryCode:c.country_code,
    regionIso:c.region_id ?? "",region:c.region_id ?? "",lat:c.lat ?? 0,lng:c.lng ?? 0 })) as NetworkSnapshot["cities"];
  const rates = new Map<string, (typeof ratesResult.data)[number]>();
  for (const rate of ratesResult.data ?? []) if (!rates.has(rate.route_id) && (!rate.effective_to || new Date(rate.effective_to)>new Date())) rates.set(rate.route_id,rate);
  const routes: Route[] = (routesResult.data ?? []).flatMap(r=>{
    const rate = rates.get(r.id);
    if (!rate) return [];
    return [{ id:r.id,originCityId:r.origin_city_id,destinationCityId:r.destination_city_id,
      tier:r.service_tier,isActive:r.is_active,transitDaysMin:r.transit_days_min,transitDaysMax:r.transit_days_max,
      requiresCustoms:r.requires_customs,placeholder:false,
      rateCard:{ currency:rate.currency,basis:rate.basis,baseRate:Number(rate.base_rate),
        perUnitRate:Number(rate.per_unit_rate),routeRateMultiplierBps:rate.route_rate_multiplier_bps,
        volumetricDivisor:rate.volumetric_divisor,fuelSurchargeBps:rate.fuel_surcharge_bps,
        customsHandlingFee:Number(rate.customs_handling_fee),marginBps:rate.margin_bps,minCharge:Number(rate.min_charge) } } as Route];
  });
  return { countries,cities,routes };
}

/**
 * Active offices, as staff maintain them in /admin/settings/offices. Falls back to the
 * typed seed when Supabase is not configured, unreachable or still empty.
 */
export async function getOffices(): Promise<Office[]> {
  const env = supabaseEnv();
  if (!env) return OFFICES;
  const db = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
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

export async function getCorridors(): Promise<Corridor[]> {
  return CORRIDORS;
}
