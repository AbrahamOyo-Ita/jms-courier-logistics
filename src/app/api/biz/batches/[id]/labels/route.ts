import { adminDb } from "@/server/db";
import { loadShipmentLabels, pdfResponse, renderLabels } from "@/server/documents/labels";
import { getMerchantContext } from "@/server/merchant/context";

export const runtime = "nodejs";

/** Every label of a paid bulk batch in one 4x6 PDF, one page per shipment. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const ctx = await getMerchantContext();
  if (!ctx) return new Response(null, { status: 401 });
  const db = adminDb();
  const { data: batch } = await db
    .from("booking_batches")
    .select("id,status")
    .eq("id", id)
    .eq("organization_id", ctx.org.id)
    .maybeSingle();
  if (!batch || batch.status !== "paid") return new Response(null, { status: 404 });
  const { data: rows } = await db.from("booking_batch_rows").select("shipment_id").eq("batch_id", id).order("row_no");
  const labels = await loadShipmentLabels((rows ?? []).map((r) => r.shipment_id).filter((x): x is string => Boolean(x)));
  if (!labels.length) return new Response(null, { status: 404 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  return pdfResponse(await renderLabels(labels, origin), `jms-labels-${id.slice(0, 8)}.pdf`);
}
