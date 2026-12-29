"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_BULK_ROWS, rowToBooking, type BulkRow, type DefaultSender } from "@/lib/bulk/template";
import { PAYMENT_METHODS } from "@/lib/merchant/booking-schema";
import { adminDb } from "@/server/db";
import {
  ACCOUNT_ERROR_MESSAGE,
  bookOnAccount,
  getAccountBalances,
  lockQuotes,
  priceAccountBookings,
  type PricedBooking,
} from "@/server/merchant/booking";
import { requireMerchant } from "@/server/merchant/context";
import { initializeCheckout, providerFor } from "@/server/payments/providers";

export type RowPrice =
  | { ok: true; amountMinor: number; currency: "NGN" | "GHS"; transitDaysMin: number; transitDaysMax: number; international: boolean }
  | { ok: false; code: string; message: string };

const rowsSchema = z.array(z.record(z.string(), z.string().max(500))).min(1).max(MAX_BULK_ROWS);
const input = z.object({ rows: rowsSchema, senderAddressId: z.uuid().nullable().optional() });

async function defaultSender(orgId: string, id: string | null | undefined): Promise<DefaultSender | null> {
  if (!id) return null;
  const { data } = await adminDb()
    .from("addresses")
    .select("contact_name,phone,line1,line2,city,country_code")
    .eq("id", id)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!data) return null;
  return {
    name: data.contact_name,
    phone: data.phone,
    line1: data.line1,
    line2: data.line2 ?? undefined,
    city: data.city,
    countryCode: data.country_code,
  };
}

/** Price preview for every row. Nothing is saved or charged. */
export async function priceBulkRows(raw: unknown): Promise<
  | {
      ok: true;
      prices: RowPrice[];
      totals: { currency: "NGN" | "GHS"; amountMinor: number; rows: number }[];
      balances: Awaited<ReturnType<typeof getAccountBalances>>;
    }
  | { ok: false; message: string }
> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Upload between 1 and ${MAX_BULK_ROWS} rows.` };
  const access = await requireMerchant("create_shipments");
  if (!access.ok) return access;
  const { ctx } = access;
  const sender = await defaultSender(ctx.org.id, parsed.data.senderAddressId);
  const results = await priceAccountBookings(parsed.data.rows.map((r) => rowToBooking(r as BulkRow, sender)));
  const prices: RowPrice[] = results.map((r) =>
    r.ok
      ? {
          ok: true,
          amountMinor: r.amountMinor,
          currency: r.currency,
          transitDaysMin: r.transitDaysMin,
          transitDaysMax: r.transitDaysMax,
          international: r.international,
        }
      : { ok: false, code: r.code, message: r.message },
  );
  const totals = new Map<"NGN" | "GHS", { amountMinor: number; rows: number }>();
  for (const p of prices)
    if (p.ok) {
      const t = totals.get(p.currency) ?? { amountMinor: 0, rows: 0 };
      totals.set(p.currency, { amountMinor: t.amountMinor + p.amountMinor, rows: t.rows + 1 });
    }
  return {
    ok: true,
    prices,
    totals: [...totals].map(([currency, t]) => ({ currency, ...t })),
    balances: await getAccountBalances(ctx.org.id, ctx.currency),
  };
}

/** Books every row with one payment. Card opens one checkout; wallet and credit book at once. */
export async function payBulkRows(
  raw: unknown,
): Promise<{ ok: true; batchId: string; url?: string } | { ok: false; message: string }> {
  const parsed = input
    .extend({ method: z.enum(PAYMENT_METHODS), fileName: z.string().max(200).optional(), dutiesAccepted: z.boolean().optional() })
    .safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Check the upload and payment method." };
  const access = await requireMerchant("create_shipments");
  if (!access.ok) return access;
  const { ctx } = access;
  const method = parsed.data.method;
  if (method !== "card" && !ctx.can("view_billing"))
    return { ok: false, message: "Paying from the wallet or credit line needs billing access." };
  if (method === "card" && !ctx.email) return { ok: false, message: "Add an email address to pay by card." };
  const sender = await defaultSender(ctx.org.id, parsed.data.senderAddressId);
  const results = await priceAccountBookings(parsed.data.rows.map((r) => rowToBooking(r as BulkRow, sender)));
  const failed = results.findIndex((r) => !r.ok);
  if (failed >= 0) return { ok: false, message: `Row ${failed + 1} needs fixing before payment.` };
  const priced = results as PricedBooking[];
  if (priced.some((p) => p.international) && !parsed.data.dutiesAccepted)
    return { ok: false, message: "Some rows go abroad: accept the duties and taxes notice before paying." };
  const currency = priced[0]!.currency;
  if (priced.some((p) => p.currency !== currency))
    return { ok: false, message: "One payment covers one currency. Split NGN and GHS shipments into separate files." };
  const total = priced.reduce((n, p) => n + p.amountMinor, 0);
  if (!Number.isSafeInteger(total) || total <= 0) return { ok: false, message: "The total could not be calculated." };

  const db = adminDb();
  const quoteIds = await lockQuotes(priced, { userId: ctx.userId, orgId: ctx.org.id });
  const batchId = crypto.randomUUID();
  const reference = `JMSBAT-${batchId}`;
  const provider = method === "card" ? providerFor(currency) : null;
  const { error } = await db.from("booking_batches").insert({
    id: batchId,
    organization_id: ctx.org.id,
    created_by: ctx.userId,
    file_name: parsed.data.fileName ?? null,
    payment_method: method,
    provider,
    reference,
    currency,
    total_minor: total,
    row_count: priced.length,
  });
  if (error) return { ok: false, message: "Could not save the batch. Nothing was charged." };
  const { error: rowsError } = await db.from("booking_batch_rows").insert(
    quoteIds.map((quoteId, i) => ({ batch_id: batchId, row_no: i + 1, quote_id: quoteId, amount_minor: priced[i]!.amountMinor })),
  );
  if (rowsError) return { ok: false, message: "Could not save the batch rows. Nothing was charged." };

  if (method === "card") {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (!siteUrl) return { ok: false, message: "Checkout callback is not configured." };
    try {
      const url = await initializeCheckout({
        provider: provider!,
        reference,
        amountMinor: total,
        currency,
        email: ctx.email!,
        callbackUrl: new URL(`/biz/bulk/${batchId}?reference=${encodeURIComponent(reference)}`, siteUrl).toString(),
      });
      await db.from("booking_batches").update({ checkout_url: url }).eq("id", batchId);
      return { ok: true, batchId, url };
    } catch (e) {
      await db.from("booking_batches").update({ status: "failed" }).eq("id", batchId);
      return { ok: false, message: (e as Error).message };
    }
  }

  const booked = await bookOnAccount({ quoteIds, method, reference, orgId: ctx.org.id, channel: "bulk", batchId });
  if (!booked.ok) {
    await db.from("booking_batches").update({ status: "failed" }).eq("id", batchId);
    return { ok: false, message: ACCOUNT_ERROR_MESSAGE[booked.error] };
  }
  const byQuote = new Map(booked.shipments.map((s) => [s.quoteId, s.shipmentId]));
  await Promise.all(
    quoteIds.map((q, i) =>
      db.from("booking_batch_rows").update({ shipment_id: byQuote.get(q) ?? null }).eq("batch_id", batchId).eq("row_no", i + 1),
    ),
  );
  await db.from("booking_batches").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", batchId);
  revalidatePath("/biz/bulk");
  revalidatePath("/biz/shipments");
  return { ok: true, batchId };
}
