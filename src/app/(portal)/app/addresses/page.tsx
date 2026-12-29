import type { Metadata } from "next";

import { AddressBook, type SavedAddress } from "@/components/portal/address-book";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

export const metadata: Metadata = { title: "Addresses" };

export default async function Page() {
  const session = await getPortalSession();
  let addresses: SavedAddress[] = [];
  if (session.kind === "user") {
    const db = await userDb();
    const { data } = await db
      .from("addresses")
      .select("id,label,contact_name,phone,email,line1,line2,city,region,country_code,postal_code,is_default")
      .is("organization_id", null)
      .order("is_default", { ascending: false })
      .order("label");
    addresses = (data ?? []) as SavedAddress[];
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-xs font-bold tracking-widest text-blue-700 dark:text-highlight uppercase">Address book</p>
        <h2 className="mt-1 font-display text-3xl font-bold">Your addresses</h2>
        <p className="mt-2 text-sm text-muted-foreground">Places you send from and to. Only you can see them.</p>
      </header>
      <AddressBook scope="personal" addresses={addresses} canEdit={session.kind === "user"} />
    </div>
  );
}
