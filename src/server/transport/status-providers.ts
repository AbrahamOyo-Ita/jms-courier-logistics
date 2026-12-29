import "server-only";

import type { TripPhase } from "@/lib/transport/trip-status";

/**
 * Operator status integrations (PART D, Phases 16–17). Road trips are updated by the
 * driver app with GPS. Sea and air trips can also follow an external feed through an
 * OperatorStatusProvider. Until an operator or airline supplies an API, the "manual"
 * provider applies: operator staff update the status in /operator/trips.
 */
export type ProviderStatus = { phase: TripPhase; delayMinutes?: number; note?: string };

export interface OperatorStatusProvider {
  id: string;
  mode: "sea" | "air";
  configured(): boolean;
  /** `externalRef` is the flight number or vessel voyage code stored on the trip. */
  fetchStatus(trip: { externalRef: string; departureAt: string }): Promise<ProviderStatus | null>;
}

export const manualProvider: OperatorStatusProvider = {
  id: "manual",
  mode: "sea",
  configured: () => true,
  fetchStatus: async () => null,
};

/**
 * Flight status from aviationstack (FLIGHT_STATUS_API_KEY). Off until JMS chooses an
 * air model and a data provider (docs/placeholders.md row 51). Maps the feed's states
 * to trip phases; anything unknown is ignored rather than guessed.
 */
export function mapFlightStatus(raw: {
  flight_status?: string;
  departure?: { delay?: number | null };
}): ProviderStatus | null {
  const delay = raw.departure?.delay ?? undefined;
  switch (raw.flight_status) {
    case "scheduled":
      return delay && delay > 0
        ? { phase: "scheduled", delayMinutes: delay, note: "Airline reports a late departure" }
        : null;
    case "active":
      return { phase: "in_transit" };
    case "landed":
      return { phase: "arrived" };
    case "cancelled":
      return { phase: "cancelled", note: "Flight cancelled by the airline" };
    default:
      return null;
  }
}

/** `secretEnv` comes from the operator's integration record; the key itself stays in the environment. */
export function aviationstackProvider(secretEnv = "FLIGHT_STATUS_API_KEY"): OperatorStatusProvider {
  return {
    id: "aviationstack",
    mode: "air",
    configured: () => Boolean(process.env[secretEnv]),
    async fetchStatus({ externalRef, departureAt }) {
      const key = process.env[secretEnv];
      if (!key) return null;
      const url = new URL("https://api.aviationstack.com/v1/flights");
      url.searchParams.set("access_key", key);
      url.searchParams.set("flight_iata", externalRef);
      url.searchParams.set("flight_date", departureAt.slice(0, 10));
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) return null;
        const body = (await res.json()) as {
          data?: { flight_status?: string; departure?: { delay?: number | null } }[];
        };
        return body.data?.[0] ? mapFlightStatus(body.data[0]) : null;
      } catch {
        return null;
      }
    },
  };
}

export const flightStatusProvider = aviationstackProvider();

/**
 * The status feed for one operator (client decision §8: configured per airline or
 * travel partner). Uses the operator's active "status" integration; without one, the
 * trip is updated by hand (or by the driver app on road).
 */
export function providerFor(
  mode: string,
  integration?: { provider: string; secret_env: string | null; status: string } | null,
): OperatorStatusProvider | null {
  if (integration && integration.status === "active") {
    if (integration.provider === "aviationstack" && mode === "air") {
      const p = aviationstackProvider(integration.secret_env ?? undefined);
      return p.configured() ? p : null;
    }
    return null;
  }
  return null;
}
