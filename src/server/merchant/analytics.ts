import "server-only";

import { userDb } from "@/server/db";

export type MonthStat = {
  month: string;
  currency: "NGN" | "GHS";
  shipments: number;
  spendMinor: number;
  delivered: number;
  onTime: number;
};
export type RouteStat = { origin: string; destination: string; shipments: number; spendMinor: number; currency: "NGN" | "GHS" };

/** Monthly volume, spend and on-time delivery, read as the member (RLS-checked RPCs). */
export async function getMerchantAnalytics(orgId: string, months = 12) {
  const db = await userDb();
  const [stats, routes] = await Promise.all([
    db.rpc("merchant_monthly_stats", { p_org: orgId, p_months: months }),
    db.rpc("merchant_top_routes", { p_org: orgId, p_months: months }),
  ]);
  if (stats.error || routes.error) throw new Error("Analytics could not be loaded.");
  const monthly: MonthStat[] = (stats.data ?? []).map((r: Record<string, unknown>) => ({
    month: String(r.month),
    currency: r.currency as MonthStat["currency"],
    shipments: Number(r.shipments),
    spendMinor: Number(r.spend_minor),
    delivered: Number(r.delivered),
    onTime: Number(r.on_time),
  }));
  const top: RouteStat[] = (routes.data ?? []).map((r: Record<string, unknown>) => ({
    origin: String(r.origin_city_id),
    destination: String(r.destination_city_id),
    shipments: Number(r.shipments),
    spendMinor: Number(r.spend_minor),
    currency: r.currency as RouteStat["currency"],
  }));
  return { monthly, top };
}

/** The last `n` calendar months as YYYY-MM-01 keys, oldest first. */
export function lastMonths(n: number, now = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1));
    return d.toISOString().slice(0, 10);
  });
}

export const monthLabel = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });

/** Rows for the analytics CSV export: one row per month and currency, then the top routes. */
export function analyticsCsvRows(
  monthly: MonthStat[],
  top: RouteStat[],
  cityName: (id: string) => string,
): { headers: string[]; rows: (string | number)[][] } {
  const rate = (m: MonthStat) => (m.delivered ? Math.round((m.onTime / m.delivered) * 1000) / 10 : "");
  const rows: (string | number)[][] = monthly.map((m) => [
    "month",
    m.month.slice(0, 7),
    "",
    m.currency,
    m.shipments,
    (m.spendMinor / 100).toFixed(2),
    m.delivered,
    m.onTime,
    rate(m),
  ]);
  for (const r of top)
    rows.push(["route", "", `${cityName(r.origin)} → ${cityName(r.destination)}`, r.currency, r.shipments, (r.spendMinor / 100).toFixed(2), "", "", ""]);
  return {
    headers: ["type", "month", "route", "currency", "shipments", "spend", "delivered", "delivered_on_time", "on_time_rate_percent"],
    rows,
  };
}
