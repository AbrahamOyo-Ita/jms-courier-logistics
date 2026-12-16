/** Rating dimensions (Phase 14) and performance aggregation for management analytics. */
export const RATING_DIMENSIONS = [
  { key: "professionalism", label: "Driver professionalism" },
  { key: "punctuality", label: "Punctuality" },
  { key: "safety", label: "Safety" },
  { key: "cleanliness", label: "Vehicle cleanliness" },
  { key: "service", label: "Customer service" },
  { key: "overall", label: "Overall experience" },
] as const;
export type RatingKey = (typeof RATING_DIMENSIONS)[number]["key"];
export type RatingRow = Record<RatingKey, number>;

export type DriverPerformance = {
  ratings: number;
  averages: Record<RatingKey, number | null>;
  trips: number;
  onTimeDepartureRate: number | null;
  complaints: number;
  incidents: number;
  /** Below 3.5 overall, or any incident: flag for review. */
  flagged: boolean;
};

export function aggregatePerformance(input: {
  ratings: RatingRow[];
  trips: { departureAt: string; departedAt: string | null }[];
  cases: { kind: "complaint" | "safety_incident" }[];
  onTimeGraceMinutes?: number;
}): DriverPerformance {
  const grace = (input.onTimeGraceMinutes ?? 15) * 60_000;
  const averages = Object.fromEntries(
    RATING_DIMENSIONS.map(({ key }) => [
      key,
      input.ratings.length
        ? Math.round((input.ratings.reduce((s, r) => s + r[key], 0) / input.ratings.length) * 10) / 10
        : null,
    ]),
  ) as Record<RatingKey, number | null>;
  const departed = input.trips.filter((t) => t.departedAt);
  const onTime = departed.filter(
    (t) => new Date(t.departedAt!).getTime() - new Date(t.departureAt).getTime() <= grace,
  ).length;
  const incidents = input.cases.filter((c) => c.kind === "safety_incident").length;
  return {
    ratings: input.ratings.length,
    averages,
    trips: input.trips.length,
    onTimeDepartureRate: departed.length ? Math.round((onTime / departed.length) * 100) : null,
    complaints: input.cases.length - incidents,
    incidents,
    flagged: incidents > 0 || (averages.overall !== null && averages.overall < 3.5),
  };
}
