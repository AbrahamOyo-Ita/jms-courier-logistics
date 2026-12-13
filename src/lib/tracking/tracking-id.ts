/**
 * Tracking IDs (A5 rule 3): JMS-{ORIGIN_ISO2}-{DEST_ISO2}-{6-digit sequence}.
 * e.g. JMS-NG-GH-000125 (international), JMS-NG-NG-000431 (domestic).
 * The sequence itself is allocated by the database at booking (Phase 3).
 */

export const TRACKING_ID_PATTERN = /^JMS-[A-Z]{2}-[A-Z]{2}-\d{6}$/;

export type ParsedTrackingId = { origin: string; destination: string; sequence: number; international: boolean };

export function formatTrackingId(origin: string, destination: string, sequence: number): string {
  const o = origin.toUpperCase();
  const d = destination.toUpperCase();
  if (!/^[A-Z]{2}$/.test(o) || !/^[A-Z]{2}$/.test(d)) throw new Error("Country codes must be ISO 3166-1 alpha-2");
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 999_999) throw new Error("Sequence must be 1–999999");
  return `JMS-${o}-${d}-${String(sequence).padStart(6, "0")}`;
}

/** Normalises user input (case, spaces, missing dashes) and validates. */
export function normaliseTrackingId(input: string): string | null {
  const compact = input.toUpperCase().replace(/[\s_–—-]+/g, "");
  const m = compact.match(/^JMS([A-Z]{2})([A-Z]{2})(\d{6})$/);
  return m ? `JMS-${m[1]}-${m[2]}-${m[3]}` : null;
}

export function parseTrackingId(input: string): ParsedTrackingId | null {
  const id = normaliseTrackingId(input);
  if (!id) return null;
  const [, origin, destination, seq] = id.split("-");
  return { origin, destination, sequence: Number(seq), international: origin !== destination };
}

/** Pull a tracking ID out of scanned or pasted text (a raw ID or a /track/… URL). */
export function extractTrackingId(text: string): string | null {
  const match = text.toUpperCase().match(/JMS-[A-Z]{2}-[A-Z]{2}-\d{6}/);
  return match ? match[0] : null;
}
