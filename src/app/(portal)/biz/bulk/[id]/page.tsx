import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown, PackageCheck } from "lucide-react";

import { BizPage, NoBusiness, Panel } from "@/components/biz/biz-shell";
import { StatusChip } from "@/components/admin/finance/finance-shell";
import { formatMoney } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { getMerchantContext } from "@/server/merchant/context";
import { BATCH_REFERENCE, confirmBatchPayment } from "@/server/payments/confirm";

export const metadata: Metadata = { title: "Bulk batch" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reference?: string }>;
}) {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  const { id } = await params;
  const { reference } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminDb();
  const load = () =>
    db
      .from("booking_batches")
      .select("id,reference,file_name,status,payment_method,currency,total_minor,row_count,created_at,paid_at")
      .eq("id", id)
      .eq("organization_id", ctx.org.id)
      .maybeSingle();
  let { data: batch } = await load();
  if (!batch) notFound();
  // Returning from checkout: confirm with the provider (the webhook does the same).
  const returned = reference ?? "";
  if (batch.status === "awaiting_payment" && returned === batch.reference && BATCH_REFERENCE.test(returned)) {
    if (await confirmBatchPayment(returned).catch(() => false)) batch = (await load()).data ?? batch;
  }
  const { data: rows } = await db
    .from("booking_batch_rows")
    .select("row_no,amount_minor,shipment_id")
    .eq("batch_id", id)
    .order("row_no");
  const ids = (rows ?? []).map((r) => r.shipment_id).filter((x): x is string => Boolean(x));
  const { data: shipments } = ids.length
    ? await db.from("shipments").select("id,tracking_id,client_reference,origin_city_id,destination_city_id,status").in("id", ids)
    : { data: [] };
  const byId = new Map((shipments ?? []).map((s) => [s.id, s]));
  const paid = batch.status === "paid";
  return (
    <BizPage
      icon={PackageCheck}
      eyebrow="Bulk batch"
      title={batch.file_name || "Bulk upload"}
      description={`${batch.row_count} shipments · ${formatMoney(Number(batch.total_minor), batch.currency)} · paid by ${batch.payment_method}`}
      actions={
        paid ? (
          <a
            href={`/api/biz/batches/${batch.id}/labels`}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-gold-500 px-5 text-sm font-bold text-navy-950"
          >
            <FileDown className="size-4" aria-hidden /> Download all labels (PDF)
          </a>
        ) : null
      }
    >
      <Link href="/biz/bulk" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" aria-hidden /> Bulk upload
      </Link>
      {!paid ? (
        <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {batch.status === "awaiting_payment"
            ? "We're waiting for the payment provider to confirm. This page updates when you reload it; nothing is booked until payment is confirmed."
            : "This batch was not booked and nothing was charged. Upload the file again to retry."}
        </p>
      ) : null}
      <Panel title="Shipments" id="rows" action={<StatusChip status={batch.status === "awaiting_payment" ? "pending" : batch.status} />}>
        <ul className="divide-y">
          {(rows ?? []).map((r) => {
            const s = r.shipment_id ? byId.get(r.shipment_id) : null;
            return (
              <li key={r.row_no} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="w-8 font-mono text-xs text-muted-foreground">{r.row_no}</span>
                {s ? (
                  <Link href={`/biz/shipments/${s.id}`} className="font-mono font-bold hover:text-blue-700">
                    {s.tracking_id}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Awaiting payment</span>
                )}
                <span className="text-muted-foreground">
                  {s ? `${s.origin_city_id} → ${s.destination_city_id}` : ""}
                  {s?.client_reference ? ` · ${s.client_reference}` : ""}
                </span>
                <span className="ml-auto font-mono">{formatMoney(Number(r.amount_minor), batch.currency)}</span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </BizPage>
  );
}
