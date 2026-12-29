/** Date helpers for dashboard figures. Days are UTC, like the rest of the admin counts. */
const DAY = 86_400_000;

export function utcDayStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

export type TrendData = { points: { label: string; value: number }[]; total: number; previous: number };

/** Daily counts for the last `days` days (today included), and the total of the `days` before them. */
export function dailyTrend(timestamps: string[], now: Date, days = 28): TrendData {
  const start = addDays(utcDayStart(now), -(days - 1));
  const counts = new Array<number>(days).fill(0);
  let previous = 0;
  for (const t of timestamps) {
    const i = Math.floor((new Date(t).getTime() - start.getTime()) / DAY);
    if (i >= 0 && i < days) counts[i]! += 1;
    else if (i < 0 && i >= -days) previous += 1;
  }
  return {
    points: counts.map((value, i) => ({
      label: addDays(start, i).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
      value,
    })),
    total: counts.reduce((a, b) => a + b, 0),
    previous,
  };
}

export type ArrivalDay = { iso: string; weekday: string; day: number; count: number; today: boolean };

/** Parcels due per day for the next seven days, today first. */
export function arrivalWeek(etas: string[], now: Date): ArrivalDay[] {
  const start = utcDayStart(now);
  const counts = new Map<string, number>();
  for (const eta of etas) {
    const key = new Date(eta).toISOString().slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    const iso = d.toISOString().slice(0, 10);
    return {
      iso,
      weekday: d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
      day: d.getUTCDate(),
      count: counts.get(iso) ?? 0,
      today: i === 0,
    };
  });
}
