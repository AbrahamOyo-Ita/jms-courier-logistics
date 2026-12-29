/**
 * Calendar maths on plain ISO dates ("YYYY-MM-DD"). No time zones: a date is a day in
 * the user's calendar, which is what a pickup or delivery date means. Weeks start on
 * Monday (Nigeria and Ghana).
 */

export type IsoDate = string;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(v: unknown): v is IsoDate {
  if (typeof v !== "string") return false;
  const m = v.match(ISO);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  return d.getUTCFullYear() === +m[1]! && d.getUTCMonth() === +m[2]! - 1 && d.getUTCDate() === +m[3]!;
}

export function toIso(y: number, m0: number, d: number): IsoDate {
  const dt = new Date(Date.UTC(y, m0, d));
  return dt.toISOString().slice(0, 10);
}

export function parts(iso: IsoDate): { y: number; m0: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return { y, m0: m - 1, d };
}

export function addDays(iso: IsoDate, n: number): IsoDate {
  const { y, m0, d } = parts(iso);
  return toIso(y, m0, d + n);
}

/** Adds months, clamping the day (31 Jan + 1 month → 28/29 Feb). */
export function addMonths(iso: IsoDate, n: number): IsoDate {
  const { y, m0, d } = parts(iso);
  const last = daysInMonth(y, m0 + n);
  return toIso(y, m0 + n, Math.min(d, last));
}

export function daysInMonth(y: number, m0: number): number {
  return new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayMon0(iso: IsoDate): number {
  const { y, m0, d } = parts(iso);
  return (new Date(Date.UTC(y, m0, d)).getUTCDay() + 6) % 7;
}

/** Today in the given time zone (default Africa/Lagos, WAT). */
export function todayIso(timeZone = "Africa/Lagos", now: Date = new Date()): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * Date-and-time fields have no zone. JMS runs on Lagos time (UTC+1 all year, no daylight
 * saving), so they are always shown and read as Lagos time, on the server and in the
 * browser alike.
 */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** ISO instant → "YYYY-MM-DDTHH:mm" in Lagos time, for a date-and-time field. */
export function toLagosInput(instant: string | number | Date): string {
  const ms = new Date(instant).getTime();
  return Number.isNaN(ms) ? "" : new Date(ms + LAGOS_OFFSET_MS).toISOString().slice(0, 16);
}

/** "YYYY-MM-DDTHH:mm" typed as Lagos time → ISO instant, or null when it is not a real date. */
export function fromLagosInput(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const date = new Date(`${local}:00+01:00`);
  // Round trip: refuses 31 February, which Date would roll into March.
  return Number.isNaN(date.getTime()) || toLagosInput(date) !== local ? null : date.toISOString();
}

export type CalendarDay = { iso: IsoDate; day: number; inMonth: boolean };

/** Six Monday-first weeks covering the month, so the grid never changes height. */
export function monthGrid(y: number, m0: number): CalendarDay[][] {
  const first = toIso(y, m0, 1);
  const start = addDays(first, -weekdayMon0(first));
  const weeks: CalendarDay[][] = [];
  for (let w = 0; w < 6; w++) {
    const row: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const iso = addDays(start, w * 7 + i);
      const p = parts(iso);
      row.push({ iso, day: p.d, inMonth: p.m0 === ((m0 % 12) + 12) % 12 });
    }
    weeks.push(row);
  }
  return weeks;
}

export function clampIso(iso: IsoDate, min?: IsoDate, max?: IsoDate): IsoDate {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

export function formatIso(
  iso: IsoDate,
  opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", year: "numeric" },
): string {
  const { y, m0, d } = parts(iso);
  return new Intl.DateTimeFormat("en-NG", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m0, d)));
}

/* ------------------------------------ Times ------------------------------------ */

export type HhMm = string;

export function isHhMm(v: unknown): v is HhMm {
  return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function minutesOf(t: HhMm): number {
  const [h, m] = t.split(":").map(Number) as [number, number];
  return h * 60 + m;
}

export function hhmm(minutes: number): HhMm {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Time slots from `start` up to and including `end`, every `stepMinutes`. */
export function timeSlots(start: HhMm, end: HhMm, stepMinutes: number): HhMm[] {
  if (stepMinutes <= 0) throw new Error("stepMinutes must be positive");
  const out: HhMm[] = [];
  for (let m = minutesOf(start); m <= minutesOf(end); m += stepMinutes) out.push(hhmm(m));
  return out;
}

/** "14:30" → "2:30 pm" (12-hour clock is the common reading in Nigeria and Ghana). */
export function formatTime(t: HhMm): string {
  const m = minutesOf(t);
  const h = Math.floor(m / 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function dayPart(t: HhMm): "Morning" | "Afternoon" | "Evening" {
  const h = Math.floor(minutesOf(t) / 60);
  return h < 12 ? "Morning" : h < 17 ? "Afternoon" : "Evening";
}
