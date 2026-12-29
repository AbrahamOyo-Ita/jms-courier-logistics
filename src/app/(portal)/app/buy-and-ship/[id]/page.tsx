import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, ShoppingBag } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { BuyShipCancel, BuyShipPay } from "@/components/buyship/pay-panel";
import { BuyShipSteps } from "@/components/buyship/status";
import { BUY_SHIP_STATUS_META, type BuyShipStatus } from "@/lib/buyship/schema";
import { formatMoney } from "@/lib/pricing/engine";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { BUYSHIP_REFERENCE, confirmBuyShipPayment } from "@/server/payments/confirm";

export const metadata: Metadata = { title: "Buy & Ship request" };

const fmtForeign = (minor: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reference?: string }> }) {
  const [{ id }, { reference }] = await Promise.all([params, searchParams]);
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured() || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  let notice: string | null = null;
  if (reference && BUYSHIP_REFERENCE.test(reference))
    notice = (await confirmBuyShipPayment(reference).catch(() => false))
      ? "Payment received. We'll place your order and update you here."
      : "We're waiting for the payment provider to confirm. This page updates once it does.";
  const db = adminDb();
  const { data: r } = await db.from("buy_ship_requests").select("*").eq("id", id).eq("user_id", session.user.id).maybeSingle();
  if (!r) notFound();
  const [{ data: items }, { data: events }, { data: wallet }, { data: shipment }] = await Promise.all([
    db.from("buy_ship_items").select("*").eq("request_id", r.id).order("position"),
    db.from("buy_ship_events").select("id,status,note,created_at").eq("request_id", r.id).order("id", { ascending: false }),
    db.from("wallet_balances").select("balance_minor").eq("user_id", session.user.id).eq("currency", r.currency).maybeSingle(),
    r.shipment_id ? db.from("shipments").select("tracking_id").eq("id", r.shipment_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const cur = r.currency as "NGN" | "GHS";
  const status = r.status as BuyShipStatus;
  const expired = r.quote_expires_at && new Date(r.quote_expires_at).getTime() < Date.now();
  const address = r.delivery_address as { name: string; phone: string; line1: string; line2?: string; city: string; countryCode: string };
  return (
    <BizPage icon={ShoppingBag} eyebrow={`Buy & Ship · ${r.reference}`} title={BUY_SHIP_STATUS_META[status]?.label ?? status} description={BUY_SHIP_STATUS_META[status]?.customer ?? ""}>
      <Link href="/app/buy-and-ship" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" aria-hidden /> Buy & Ship
      </Link>
      {notice ? <p role="status" className="rounded-2xl border bg-card p-4 text-sm">{notice}</p> : null}
      {status !== "cancelled" ? (
        <Panel>
          <BuyShipSteps status={status} />
        </Panel>
      ) : (
        <p role="status" className="rounded-2xl border bg-card p-4 text-sm">
          Cancelled: {r.cancel_reason}. {r.refunded_at ? "The full amount was returned to your JMS wallet." : ""}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <div className="space-y-4">
          <Panel title={`Items (${items?.length ?? 0})`}>
            <ul className="divide-y">
              {(items ?? []).map((it) => (
                <li key={it.id} className="flex flex-wrap items-start gap-3 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{it.description}</span>
                    <span className="text-xs text-muted-foreground">{[it.options, `Qty ${it.quantity}`].filter(Boolean).join(" · ")}</span>
                    <a href={it.product_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 flex items-center gap-1 truncate text-xs font-semibold text-blue-700 dark:text-highlight">
                      <ExternalLink className="size-3" aria-hidden /> View product
                    </a>
                  </span>
                  <span className="font-mono">{fmtForeign(Number(it.unit_price_minor) * it.quantity, it.price_currency)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Store prices as you entered them. Your quote converts them to {cur}.</p>
          </Panel>
          <Panel title="History">
            <ol className="space-y-3">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600" aria-hidden />
                  <span>
                    <span className="font-semibold">{BUY_SHIP_STATUS_META[e.status as BuyShipStatus]?.label ?? e.status}</span>{" "}
                    <span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>
                    {e.note ? <span className="block text-muted-foreground">{e.note}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel title="Quote">
            {r.total_minor ? (
              <div className="space-y-4 text-sm">
                <dl className="space-y-1.5">
                  {[
                    ["Item cost", r.item_cost_minor],
                    ["Service fee", r.service_fee_minor],
                    ["Shipping", r.shipping_minor],
                    ["Duties estimate", r.duties_estimate_minor],
                  ].map(([label, v]) => (
                    <div key={label as string} className="flex justify-between gap-3">
                      <dt>{label}</dt>
                      <dd className="font-mono">{formatMoney(Number(v ?? 0), cur)}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-3 border-t pt-2 font-bold">
                    <dt>Total</dt>
                    <dd className="font-mono">{formatMoney(Number(r.total_minor), cur)}</dd>
                  </div>
                </dl>
                {r.quote_note ? <p className="rounded-xl bg-muted/60 p-3 text-xs">{r.quote_note}</p> : null}
                <p className="text-xs text-muted-foreground">
                  The duties figure is an estimate; customs sets the final amount on arrival and any difference is settled before release.
                </p>
                {status === "quoted" ? (
                  expired && !r.payment_reference ? (
                    <p className="text-sm text-amber-800">This quote expired. Ask support for a fresh one.</p>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">
                        Valid until {new Date(r.quote_expires_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.
                      </p>
                      <BuyShipPay id={r.id} walletEnough={Number(wallet?.balance_minor ?? 0) >= Number(r.total_minor)} checkoutStarted={Boolean(r.payment_reference)} />
                    </>
                  )
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">We’re preparing your quote. You’ll get a notification when it’s ready.</p>
            )}
          </Panel>
          <Panel title="Delivery">
            <p className="text-sm">
              {address.name} · {address.phone}
              <br />
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}
              <br />
              {address.city}, {address.countryCode}
            </p>
            {shipment?.tracking_id ? (
              <Link href={`/track/${shipment.tracking_id}`} className="mt-3 inline-block font-mono text-sm font-semibold text-blue-700 dark:text-highlight underline">
                Track {shipment.tracking_id}
              </Link>
            ) : null}
          </Panel>
          <Panel>
            <div className="flex flex-wrap items-center gap-4">
              <Link href={`/app/support?buyShip=${r.id}#new-request`} className="text-sm font-semibold text-blue-700 dark:text-highlight underline">
                Ask about this request
              </Link>
              {(status === "requested" || status === "quoted") && !r.payment_reference ? <BuyShipCancel id={r.id} /> : null}
            </div>
          </Panel>
        </div>
      </div>
    </BizPage>
  );
}
