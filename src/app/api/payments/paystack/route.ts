import { confirmProviderPayment } from "@/server/payments/confirm";
import { validPaystackSignature } from "@/server/payments/webhook-signatures";
import { refreshRefund, refreshRefundByProviderId } from "@/server/finance/settle";
import { confirmPartnerTransfer } from "@/server/phase6/payouts";
import { adminDb } from "@/server/db";

export const runtime = "nodejs";

type Payload = {
  event?: string;
  data?: { reference?: string; id?: number | string; transaction_reference?: string; refund_reference?: string };
};

/**
 * Paystack webhooks, signature-checked. The payload is only a hint: every event is
 * re-verified with the Paystack API before anything changes, and every handler is
 * idempotent, so retries are safe. Non-2xx asks Paystack to retry later.
 */
export async function POST(request: Request) {
  const raw = Buffer.from(await request.arrayBuffer());
  if (!validPaystackSignature(raw, request.headers)) return new Response(null, { status: 401 });
  let payload: Payload;
  try {
    payload = JSON.parse(raw.toString("utf8"));
  } catch {
    return new Response(null, { status: 400 });
  }
  const event = payload.event ?? "";
  const data = payload.data ?? {};
  try {
    if (event === "charge.success" && typeof data.reference === "string") {
      const shipmentId = await confirmProviderPayment(data.reference);
      return new Response(null, { status: shipmentId ? 200 : 503 });
    }
    if (event.startsWith("refund.")) {
      const id = data.id != null ? String(data.id) : null;
      const byId = id ? await refreshRefundByProviderId(id) : null;
      if (!byId && typeof data.transaction_reference === "string") {
        // Fall back to every refund in progress on that payment.
        const db = adminDb();
        const { data: payment } = await db
          .from("payments")
          .select("id")
          .eq("reference", data.transaction_reference)
          .maybeSingle();
        if (payment) {
          const { data: open } = await db
            .from("refunds")
            .select("id")
            .eq("payment_id", payment.id)
            .eq("status", "processing");
          for (const r of open ?? []) await refreshRefund(r.id);
        }
      }
      return new Response(null, { status: 200 });
    }
    if (event.startsWith("transfer.") && typeof data.reference === "string") {
      await confirmPartnerTransfer(data.reference);
      return new Response(null, { status: 200 });
    }
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
