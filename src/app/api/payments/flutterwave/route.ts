import { confirmProviderPayment } from "@/server/payments/confirm";
import { validFlutterwaveSignature } from "@/server/payments/webhook-signatures";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!validFlutterwaveSignature(request.headers)) return new Response(null, { status: 401 });
  let payload: { event?: string; data?: { tx_ref?: string; id?: number; status?: string } };
  try { payload = await request.json(); } catch { return new Response(null, { status: 400 }); }
  if (payload.event !== "charge.completed" || payload.data?.status !== "successful" ||
      typeof payload.data.tx_ref !== "string" || !Number.isSafeInteger(payload.data.id))
    return new Response(null, { status: 200 });
  try {
    const shipmentId = await confirmProviderPayment(payload.data.tx_ref, String(payload.data.id));
    if (!shipmentId) return new Response(null, { status: 503 });
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
