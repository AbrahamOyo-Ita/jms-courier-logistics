/** Merchant staff permissions (A7). The owner always holds every permission. */
export const MERCHANT_PERMISSIONS = ["create_shipments", "view_billing", "manage_team", "manage_api"] as const;
export type MerchantPermission = (typeof MERCHANT_PERMISSIONS)[number];

export const PERMISSION_META: Record<MerchantPermission, { label: string; description: string }> = {
  create_shipments: { label: "Create shipments", description: "Book single and bulk shipments and manage the address book." },
  view_billing: { label: "View billing", description: "See the wallet, top up, credit invoices and spend analytics." },
  manage_team: { label: "Manage team", description: "Invite and remove members and change their permissions." },
  manage_api: { label: "Manage API", description: "Create API keys, webhook endpoints and read request logs." },
};

export function hasPermission(
  member: { role: string; permissions: readonly string[] } | null | undefined,
  permission: MerchantPermission,
): boolean {
  if (!member) return false;
  return member.role === "merchant_owner" || member.permissions.includes(permission);
}

/** Of `wanted`, what this member does not hold and so may not give to (or take from) anyone. */
export function permissionsBeyond(
  member: { role: string; permissions: readonly string[] },
  wanted: readonly MerchantPermission[],
): MerchantPermission[] {
  return wanted.filter((p) => !hasPermission(member, p));
}
