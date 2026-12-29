import "server-only";

import { getPortalSession } from "@/server/auth/session";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { getMerchantContext } from "@/server/merchant/context";
import { getNetwork } from "@/server/network/repository";

/** Who the claims and support screens are for: a personal customer (/app) or a business member (/biz). */
export async function caseOwner(basePath: "/app" | "/biz") {
  if (!adminConfigured()) return null;
  const session = await getPortalSession();
  if (session.kind !== "user") return null;
  if (basePath === "/biz") {
    const ctx = await getMerchantContext();
    if (!ctx) return null;
    return { userId: session.user.id, orgId: ctx.org.id, canShip: ctx.can("create_shipments") };
  }
  return { userId: session.user.id, orgId: null as string | null, canShip: true };
}

/** Paid, active shipments the user may claim for (own, or the business's when allowed). */
export async function claimableShipments(owner: { userId: string; orgId: string | null; canShip: boolean }) {
  if (owner.orgId && !owner.canShip) return [];
  let q = adminDb()
    .from("shipments")
    .select("id,tracking_id,status,origin_city_id,destination_city_id,paid_currency")
    .not("paid_amount_minor", "is", null)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(100);
  q = owner.orgId ? q.eq("organization_id", owner.orgId) : q.eq("sender_user_id", owner.userId).is("organization_id", null);
  const [{ data }, net] = await Promise.all([q, getNetwork()]);
  const name = new Map(net.cities.map((c) => [c.id, c.name]));
  return (data ?? []).map((s) => ({
    id: s.id as string,
    trackingId: s.tracking_id as string,
    status: s.status as string,
    currency: s.paid_currency as string | null,
    route: `${name.get(s.origin_city_id) ?? s.origin_city_id} → ${name.get(s.destination_city_id) ?? s.destination_city_id}`,
  }));
}
