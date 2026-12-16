import "server-only";

/**
 * Partner integrations JMS can switch on (client decision §8: the air booking interface
 * stays configurable for many airline and travel partners). An integration can only be
 * activated when its adapter exists in code; the rest are listed so staff can record a
 * partner's details while the contract and adapter are prepared, and stay inactive.
 */
export type IntegrationPurpose = "status" | "schedule" | "booking";

export type IntegrationProvider = {
  id: string;
  label: string;
  purposes: IntegrationPurpose[];
  modes: ("road" | "sea" | "air")[];
  /** True when JMS has a working adapter for this provider. */
  implemented: boolean;
  note: string;
};

export const INTEGRATION_PROVIDERS: IntegrationProvider[] = [
  {
    id: "manual",
    label: "Manual (operator or JMS staff update trips)",
    purposes: ["status", "schedule", "booking"],
    modes: ["road", "sea", "air"],
    implemented: true,
    note: "Default. Trips are scheduled and updated in the portal; seats are sold from JMS inventory.",
  },
  {
    id: "aviationstack",
    label: "aviationstack flight status",
    purposes: ["status"],
    modes: ["air"],
    implemented: true,
    note: "Reads flight status by flight number. Needs an API key in the named environment variable.",
  },
  {
    id: "partner_api",
    label: "Partner booking API (per contract)",
    purposes: ["schedule", "booking"],
    modes: ["sea", "air"],
    implemented: false,
    note: "For a GDS, NDC or airline/travel-partner API. Stays inactive until a contract, credentials and an adapter exist.",
  },
];

export function providerById(id: string): IntegrationProvider | undefined {
  return INTEGRATION_PROVIDERS.find((p) => p.id === id);
}

/** Whether staff may set this integration to testing or active. */
export function canActivate(provider: string, purpose: IntegrationPurpose, mode: string): string | null {
  const p = providerById(provider);
  if (!p) return "Unknown provider.";
  if (!p.purposes.includes(purpose)) return `${p.label} can't be used for ${purpose}.`;
  if (!(p.modes as string[]).includes(mode)) return `${p.label} isn't available for ${mode}.`;
  if (!p.implemented)
    return `${p.label} has no adapter yet. Save it as inactive until the partner contract is in place.`;
  return null;
}
