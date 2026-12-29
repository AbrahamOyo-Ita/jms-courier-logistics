import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";

import { BizPage, NoAccess, NoBusiness, Panel } from "@/components/biz/biz-shell";
import { BulkUpload, type SenderOption } from "@/components/biz/bulk-upload";
import { StatusChip } from "@/components/admin/finance/finance-shell";
import { formatMoney } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { getAccountBalances } from "@/server/merchant/booking";
import { getMerchantContext } from "@/server/merchant/context";

export const metadata: Metadata = { title: "Bulk upload" };

export default async function Page() {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  if (!ctx.can("create_shipments")) return <NoAccess what="bulk booking" />;
  const db = adminDb();
  const [{ data: addresses }, { data: batches }, balances] = await Promise.all([
    db
      .from("addresses")
      .select("id,label,contact_name,phone,line1,line2,city,country_code")
      .eq("organization_id", ctx.org.id)
      .order("label"),
    db
      .from("booking_batches")
      .select("id,file_name,status,payment_method,currency,total_minor,row_count,created_at")
      .eq("organization_id", ctx.org.id)
      .order("created_at", { ascending: false })
      .limit(20),
    ctx.can("view_billing") ? getAccountBalances(ctx.org.id, ctx.currency).catch(() => null) : Promise.resolve(null),
  ]);
  const senders: SenderOption[] = (addresses ?? []).map((a) => ({
    id: a.id,
    label: a.label,
    name: a.contact_name,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 ?? undefined,
    city: a.city,
    countryCode: a.country_code,
  }));
  return (
    <BizPage
      icon={Upload}
      eyebrow="Bulk booking"
      title="Book many orders at once"
      description="Upload a CSV or Excel file, match the columns, fix any rows in place, see every price, then pay once and print all labels."
    >
      {ctx.org.status !== "approved" ? (
        <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          You can prepare and price files now. Booking opens once JMS approves your business account.
        </p>
      ) : null}
      <BulkUpload
        senders={senders}
        canPayFromAccount={ctx.can("view_billing")}
        balances={balances}
        currency={ctx.currency}
      />
      <Panel title="Recent uploads" id="batches">
        {batches?.length ? (
          <ul className="divide-y">
            {batches.map((b) => (
              <li key={b.id}>
                <Link href={`/biz/bulk/${b.id}`} className="flex flex-wrap items-center gap-3 py-3 text-sm hover:text-blue-700">
                  <span className="font-semibold">{b.file_name || "Bulk upload"}</span>
                  <span className="text-muted-foreground">
                    {b.row_count} shipments · {new Date(b.created_at).toLocaleString("en-GB")}
                  </span>
                  <span className="ml-auto font-mono">{formatMoney(Number(b.total_minor), b.currency)}</span>
                  <StatusChip status={b.status === "awaiting_payment" ? "pending" : b.status} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No uploads yet. Your paid batches and their labels will be listed here.</p>
        )}
      </Panel>
    </BizPage>
  );
}
