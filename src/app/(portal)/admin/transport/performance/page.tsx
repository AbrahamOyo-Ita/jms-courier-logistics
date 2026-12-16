import type { Metadata } from "next";
import { Gauge } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Chip, Empty, Stars } from "@/components/transport/chips";
import { PreviewNote } from "@/components/transport/preview-note";
import { RATING_DIMENSIONS, aggregatePerformance, type RatingRow } from "@/lib/transport/ratings";
import { adminDb } from "@/server/db";
import { TRANSPORT_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Driver performance" };

/** Last 90 days per driver: ratings by dimension, on-time departures, complaints and incidents. */
export default async function Page() {
  const { live } = await transportStaffPage(TRANSPORT_PAGE_ROLES);
  const header = {
    icon: Gauge,
    eyebrow: "JMS Logistics & Transport",
    title: "Driver performance",
    description:
      "Last 90 days. Drivers under 3.5 overall or with any safety incident are flagged for review. On time means departed within 15 minutes of schedule.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const db = adminDb();
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [{ data: drivers }, { data: ratings }, { data: trips }, { data: cases }] = await Promise.all([
    db
      .from("transport_drivers")
      .select("id,full_name,status,organizations(name)")
      .in("status", ["approved", "suspended"])
      .order("full_name"),
    db
      .from("trip_ratings")
      .select("driver_id,professionalism,punctuality,safety,cleanliness,service,overall")
      .gte("created_at", since),
    db
      .from("trips")
      .select("id,driver_id,departure_at,delay_minutes")
      .eq("status", "completed")
      .gte("departure_at", since)
      .limit(5000),
    db.from("transport_cases").select("driver_id,kind").gte("created_at", since),
  ]);
  const tripIds = (trips ?? []).map((t) => t.id);
  const { data: departed } = tripIds.length
    ? await db.from("trip_events").select("trip_id,created_at").eq("status", "departed").in("trip_id", tripIds)
    : { data: [] };
  const departedAt = new Map((departed ?? []).map((e) => [e.trip_id, e.created_at as string]));
  const rows = (drivers ?? [])
    .map((d) => ({
      d,
      perf: aggregatePerformance({
        ratings: ((ratings ?? []) as (RatingRow & { driver_id: string })[]).filter((r) => r.driver_id === d.id),
        trips: (trips ?? [])
          .filter((t) => t.driver_id === d.id)
          .map((t) => ({ departureAt: t.departure_at, departedAt: departedAt.get(t.id) ?? null })),
        cases: ((cases ?? []) as { driver_id: string | null; kind: "complaint" | "safety_incident" }[]).filter(
          (c) => c.driver_id === d.id,
        ),
      }),
    }))
    .sort(
      (a, b) =>
        Number(b.perf.flagged) - Number(a.perf.flagged) ||
        (a.perf.averages.overall ?? 6) - (b.perf.averages.overall ?? 6),
    );
  return (
    <BizPage {...header}>
      <Panel>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Driver</th>
                  {RATING_DIMENSIONS.map((r) => (
                    <th key={r.key} className="py-2 pr-3">
                      {r.label}
                    </th>
                  ))}
                  <th className="py-2 pr-3">Trips</th>
                  <th className="py-2 pr-3">On time</th>
                  <th className="py-2 pr-3">Complaints</th>
                  <th className="py-2">Incidents</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map(({ d, perf }) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold">{d.full_name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {(d.organizations as unknown as { name: string } | null)?.name ?? "Independent"}
                      </span>
                      {perf.flagged ? <Chip tone="danger">Review</Chip> : null}
                      {d.status === "suspended" ? <Chip tone="warning">Suspended</Chip> : null}
                    </td>
                    {RATING_DIMENSIONS.map((r) => (
                      <td key={r.key} className="py-2.5 pr-3">
                        <Stars value={perf.averages[r.key]} />
                      </td>
                    ))}
                    <td className="py-2.5 pr-3 font-mono">{perf.trips}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      {perf.onTimeDepartureRate === null ? "–" : `${perf.onTimeDepartureRate}%`}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{perf.complaints}</td>
                    <td className="py-2.5 font-mono">{perf.incidents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No drivers yet" body="Approved drivers appear here with their ratings and trip record." />
        )}
      </Panel>
    </BizPage>
  );
}
