/** Great-circle distance in km (same formula as public.transport_time_notices()). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Rough ETA from the last fix: remaining distance at the recent speed (or 60 km/h). */
export function etaMinutes(remainingKm: number, speedKmh?: number | null): number {
  const speed = speedKmh && speedKmh > 5 ? speedKmh : 60;
  return Math.max(1, Math.round((remainingKm / speed) * 60));
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}
