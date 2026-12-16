/**
 * Transport modes (PART D). Road is built and launched first; sea and air reuse the same
 * engine and stay unbookable until their services pass the activation gate.
 */
export const MODES = ["road", "sea", "air"] as const;
export type Mode = (typeof MODES)[number];

export const MODE_META: Record<
  Mode,
  { label: string; code: "RD" | "SE" | "AR"; vehicle: string; driver: string; terminal: string }
> = {
  road: { label: "Road", code: "RD", vehicle: "Vehicle", driver: "Driver", terminal: "Park" },
  sea: { label: "Sea", code: "SE", vehicle: "Vessel", driver: "Captain", terminal: "Jetty" },
  air: { label: "Air", code: "AR", vehicle: "Aircraft", driver: "Pilot", terminal: "Airport" },
};

export const VEHICLE_KINDS: Record<Mode, readonly string[]> = {
  road: ["car", "minibus", "bus", "coach"],
  sea: ["boat", "ferry"],
  air: ["aircraft"],
};

export function isMode(value: unknown): value is Mode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}

export const SERVICE_STATUS_LABEL: Record<string, string> = {
  draft: "Not started",
  pending_compliance: "Awaiting compliance",
  active: "Live",
  suspended: "Suspended",
};
