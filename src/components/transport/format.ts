/** Date and time formatting for trips, in the trip's local time (Africa/Lagos for now). */
const TZ = "Africa/Lagos";

export function tripTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

export function tripDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
}

export function tripDateTime(iso: string): string {
  return `${tripDate(iso)}, ${tripTime(iso)}`;
}
