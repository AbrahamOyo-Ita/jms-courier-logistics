import { BookingWizard } from "@/components/booking/booking-wizard";
import { getNetwork } from "@/server/network/repository";
import { getProhibitedItems } from "@/server/screening/repository";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import type { BookingInput } from "@/lib/booking/schema";

export default async function Page() {
  const [network, prohibited, session] = await Promise.all([getNetwork(), getProhibitedItems(), getPortalSession()]);
  let draft: { id: string; data: Partial<BookingInput> } | null = null;
  if (session.kind === "user") {
    const { data } = await (await userDb()).from("booking_drafts").select("id,data")
      .eq("user_id", session.user.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (data && data.data && typeof data.data === "object") draft = { id: data.id, data: data.data as Partial<BookingInput> };
  }
  return <BookingWizard cities={network.cities} routes={network.routes} prohibited={prohibited} draft={draft} />;
}
