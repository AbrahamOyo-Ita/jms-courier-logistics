import "server-only";

import { CITIES, COUNTRIES, CORRIDORS, OFFICES, ROUTES } from "@/lib/network/seed";
import type { NetworkSnapshot } from "@/lib/network/serviceability";
import type { Corridor, Office } from "@/lib/network/types";

/**
 * Network data access. Until Phase 3 creates the routes/rate_cards tables, this
 * serves the typed seed. Callers must not import the seed directly.
 */
export async function getNetwork(): Promise<NetworkSnapshot> {
  return { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
}

export async function getOffices(): Promise<Office[]> {
  return OFFICES;
}

export async function getCorridors(): Promise<Corridor[]> {
  return CORRIDORS;
}
