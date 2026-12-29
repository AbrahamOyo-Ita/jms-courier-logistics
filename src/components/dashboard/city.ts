import { CITIES } from "@/lib/network/seed";

/** City name for an id; ids staff add later fall back to a readable form of the id. */
export function cityLabel(id: string): string {
  return CITIES.find((c) => c.id === id)?.name ?? id.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
