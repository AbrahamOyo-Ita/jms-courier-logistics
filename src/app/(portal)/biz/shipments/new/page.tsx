import { notFound } from "next/navigation";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { getNetwork } from "@/server/network/repository";
import { getProhibitedItems } from "@/server/screening/repository";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

export default async function Page() {
  const [network, prohibited, session] = await Promise.all([getNetwork(), getProhibitedItems(), getPortalSession()]);
  if (session.kind !== "user") notFound();
  const db = await userDb();
  const { data: memberships } = await db
    .from("organization_members")
    .select("organization_id,organizations!inner(status,kind)")
    .eq("user_id", session.user.id);
  const approved = (memberships ?? []).find((m) => {
    const org = m.organizations as unknown as { status: string; kind: string };
    return org?.status === "approved" && org.kind === "merchant";
  });
  if (!approved) notFound();
  return (
    <BookingWizard
      cities={network.cities}
      routes={network.routes}
      prohibited={prohibited}
      organizationId={approved.organization_id}
    />
  );
}
