import "server-only";

import { cache } from "react";
import { hasPermission, type MerchantPermission } from "@/lib/merchant/permissions";
import { getPortalSession } from "@/server/auth/session";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export type MerchantContext = {
  userId: string;
  email: string | null;
  org: { id: string; name: string; country_code: string; status: string };
  role: "merchant_owner" | "merchant_staff";
  permissions: string[];
  /** The business's home currency (Nigeria → NGN, Ghana → GHS). */
  currency: "NGN" | "GHS";
  can: (permission: MerchantPermission) => boolean;
};

/**
 * The signed-in member's business. Membership is read with the service role after the
 * session check, so server actions can rely on it without trusting client input.
 */
export const getMerchantContext = cache(async (): Promise<MerchantContext | null> => {
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured()) return null;
  const db = adminDb();
  const { data: memberships } = await db
    .from("organization_members")
    .select("organization_id,role,permissions,created_at")
    .eq("user_id", session.user.id)
    .in("role", ["merchant_owner", "merchant_staff"])
    .order("created_at");
  if (!memberships?.length) return null;
  const { data: orgs } = await db
    .from("organizations")
    .select("id,name,country_code,status")
    .in("id", memberships.map((m) => m.organization_id))
    .eq("kind", "merchant");
  const member = memberships.find((m) => orgs?.some((o) => o.id === m.organization_id));
  const org = orgs?.find((o) => o.id === member?.organization_id);
  if (!member || !org) return null;
  const permissions = (member.permissions ?? []) as string[];
  const shape = { role: member.role as string, permissions };
  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    org,
    role: member.role as MerchantContext["role"],
    permissions,
    currency: org.country_code === "GH" ? "GHS" : "NGN",
    can: (permission) => hasPermission(shape, permission),
  };
});

/** For server actions: the context only if the business is approved and the member holds the permission. */
export async function requireMerchant(
  permission?: MerchantPermission,
  opts: { approved?: boolean } = { approved: true },
): Promise<{ ok: true; ctx: MerchantContext } | { ok: false; message: string }> {
  const ctx = await getMerchantContext();
  if (!ctx) return { ok: false, message: "Sign in with a business account." };
  if (opts.approved !== false && ctx.org.status !== "approved")
    return { ok: false, message: "Your business account is awaiting JMS approval." };
  if (permission && !ctx.can(permission)) return { ok: false, message: "Ask your account owner for access to this." };
  return { ok: true, ctx };
}
