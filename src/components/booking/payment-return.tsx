import Link from "next/link";
import { CheckCircle2, Clock3, Package } from "lucide-react";
import { getPortalSession } from "@/server/auth/session";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { confirmProviderPayment } from "@/server/payments/confirm";

export async function PaymentReturn({ searchParams, basePath }: { searchParams: Promise<{ reference?: string; transaction_id?: string }>; basePath: "/app" | "/biz" }) {
  const session = await getPortalSession();
  const params = await searchParams;
  const reference = params.reference ?? "";
  let shipmentId: string | null = null;
  if (session.kind === "user" && adminConfigured() && /^JMS-[0-9a-f-]{36}$/.test(reference)) {
    const { data: payment } = await adminDb().from("payments").select("id,user_id,shipment_id")
      .eq("reference", reference).eq("user_id", session.user.id).maybeSingle();
    if (payment) shipmentId = payment.shipment_id ?? await confirmProviderPayment(reference, params.transaction_id);
  }
  return <div className="mx-auto max-w-2xl rounded-[28px] border bg-card p-7 text-center shadow-sm sm:p-10"><span className={`mx-auto grid size-16 place-items-center rounded-2xl ${shipmentId ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>{shipmentId ? <CheckCircle2 className="size-8"/> : <Clock3 className="size-8"/>}</span><h2 className="mt-5 font-display text-2xl font-bold">{shipmentId ? "Your shipment is booked" : "Payment confirmation pending"}</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{shipmentId ? "Your payment was verified and tracking has started. Open the shipment to see its label and next steps." : "We have not received a verified payment for this booking yet. If you have paid, check again shortly; the provider may still be processing it."}</p><div className="mt-6 flex flex-wrap justify-center gap-2">{shipmentId && <Link href={`${basePath}/shipments/${shipmentId}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"><Package className="size-4"/>View shipment</Link>}<Link href={`${basePath}/shipments`} className="inline-flex h-11 items-center rounded-xl border px-5 text-sm font-semibold">All shipments</Link></div></div>;
}
