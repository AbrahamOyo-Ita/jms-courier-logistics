import type { Metadata } from "next";
import { MapPin } from "lucide-react";

import { BizPage, NoBusiness } from "@/components/biz/biz-shell";
import { AddressBook, type SavedAddress } from "@/components/portal/address-book";
import { adminDb } from "@/server/db";
import { getMerchantContext } from "@/server/merchant/context";

export const metadata: Metadata = { title: "Address book" };

export default async function Page() {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  const { data } = await adminDb()
    .from("addresses")
    .select("id,label,contact_name,phone,email,line1,line2,city,region,country_code,postal_code,is_default")
    .eq("organization_id", ctx.org.id)
    .order("label");
  return (
    <BizPage
      icon={MapPin}
      eyebrow="Address book"
      title="Pickup points and recipients"
      description="Shared with everyone on your team. Import from a spreadsheet, and choose a saved address as the default sender for bulk uploads."
    >
      <AddressBook scope="business" addresses={(data ?? []) as SavedAddress[]} canEdit={ctx.can("create_shipments")} />
    </BizPage>
  );
}
