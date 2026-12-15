import "server-only";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

export async function getPartnerOrganization() {
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.partner !== "approved") return null;
  const db = await userDb();
  const { data: memberships, error } = await db
    .from("organization_members")
    .select("organization_id,role")
    .eq("user_id", session.user.id)
    .in("role", ["partner_admin", "partner_staff"]);
  if (error) throw new Error("Unable to load partner membership.");
  const ids = (memberships ?? []).map((member) => member.organization_id);
  if (!ids.length) return null;
  const { data: organization } = await db
    .from("organizations")
    .select("id,name,country_code,status,address,registration_number")
    .in("id", ids)
    .eq("kind", "partner")
    .eq("status", "approved")
    .limit(1)
    .maybeSingle();
  if (!organization) return null;
  return {
    ...organization,
    isAdmin: memberships?.find((member) => member.organization_id === organization.id)?.role === "partner_admin",
  };
}
