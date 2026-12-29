import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, ShoppingBag } from "lucide-react";

import { AdvanceForm, QuoteForm, StaffCancel } from "@/components/admin/buy-ship-actions";
import { BizPage, Panel } from "@/components/biz/biz-shell";
import { BuyShipChip, BuyShipSteps } from "@/components/buyship/status";
import { BUY_SHIP_STATUS_META, nextBuyShipStatus, type BuyShipStatus } from "@/lib/buyship/schema";
import { formatMoney } from "@/lib/pricing/engine";
import { screenDescription, screeningOutcome } from "@/lib/screening/screen";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { getProhibitedItems } from "@/server/screening/repository";

export const metadata = { title: "Buy & Ship request" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaffPage(["super_admin", "country_admin", "operations_manager"]);
  const { id } = await params;
  if (session.kind !== "user" || !adminConfigured() || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const scope = await getAdminScope();
  const db = adminDb();
  const { data: r } = await db.from("buy_ship_requests").select("*").eq("id", id).maybeSingle();
  if (!r || !scope.available || (scope.originCities && !scope.originCities.includes(r.destination_city_id))) notFound();
  const [{ data: items }, { data: events }, { data: rule }, { data: profile }, { data: shipment }, prohibited, authUser] = await Promise.all([
    db.from("buy_ship_items").select("*").eq("request_id", r.id).order("position"),
    db.from("buy_ship_events").select("id,status,note,created_at").eq("request_id", r.id).order("id", { ascending: false }),
    db.from("buy_ship_fee_rules").select("*").eq("currency", r.currency).single(),
    db.from("profiles").select("full_name,phone").eq("id", r.user_id).maybeSingle(),
    r.shipment_id ? db.from("shipments").select("tracking_id").eq("id", r.shipment_id).maybeSingle() : Promise.resolve({ data: null }),
    getProhibitedItems(),
    db.auth.admin.getUserById(r.user_id),
  ]);
  const cur = r.currency as "NGN" | "GHS";
  const status = r.status as BuyShipStatus;
  const next = nextBuyShipStatus(status);
  const address = r.delivery_address as Record<string, string>;
  const fmtForeign = (minor: number, c: string) => new Intl.NumberFormat("en-GB", { style: "currency", currency: c }).format(minor / 100);
  return (
    <BizPage icon={ShoppingBag} eyebrow={`Buy & Ship · ${r.reference}`} title={BUY_SHIP_STATUS_META[status].label} description={`Requested ${new Date(r.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} by ${profile?.full_name || authUser.data.user?.email || "customer"}.`}>
      <Link href="/admin/buy-and-ship" className="text-sm font-semibold text-blue-700 dark:text-highlight">← Buy & Ship queue</Link>
      {status !== "cancelled" ? <Panel><BuyShipSteps status={status} /></Panel> : <p className="rounded-2xl border bg-card p-4 text-sm">Cancelled: {r.cancel_reason}{r.refunded_at ? " · refunded to wallet" : ""}</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Panel title="Items to buy">
            <ul className="divide-y">
              {(items ?? []).map((it) => {
                const outcome = screeningOutcome(screenDescription(it.description, prohibited));
                return (
                  <li key={it.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{it.description}</span>
                        <span className="text-xs text-muted-foreground">{[it.options, `Qty ${it.quantity}`].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="font-mono">{fmtForeign(Number(it.unit_price_minor), it.price_currency)} each</span>
                    </div>
                    <a href={it.product_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 flex items-center gap-1 break-all text-xs text-blue-700 dark:text-highlight">
                      <ExternalLink className="size-3 shrink-0" aria-hidden /> {it.product_url}
                    </a>
                    {outcome !== "clear" ? <p className="mt-1 text-xs font-semibold text-amber-800">Screening: {outcome}. Check before buying.</p> : null}
                  </li>
                );
              })}
            </ul>
            {r.customer_note ? <p className="mt-3 rounded-xl bg-muted/60 p-3 text-sm"><strong>Customer note:</strong> {r.customer_note}</p> : null}
          </Panel>
          {status === "requested" || (status === "quoted" && !r.payment_reference) ? (
            <Panel title={status === "quoted" ? "Revise the quote" : "Quote"} description="Convert the store price to the customer's currency at today's rate. The service fee comes from the confirmed fee rule.">
              <QuoteForm id={r.id} currency={cur} ruleConfirmed={!rule?.is_placeholder} rule={{ percentBps: rule?.percent_bps ?? 0, minFeeMinor: Number(rule?.min_fee_minor ?? 0), flatFeeMinor: Number(rule?.flat_fee_minor ?? 0) }} />
            </Panel>
          ) : null}
          {next ? (
            <Panel title={`Next step: ${BUY_SHIP_STATUS_META[next].label}`}>
              <AdvanceForm id={r.id} next={next} hasShipment={Boolean(r.shipment_id)} />
            </Panel>
          ) : null}
          <Panel title="History">
            <ol className="space-y-2 text-sm">
              {(events ?? []).map((e) => (
                <li key={e.id}>
                  <strong>{BUY_SHIP_STATUS_META[e.status as BuyShipStatus]?.label ?? e.status}</strong>{" "}
                  <span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("en-GB")}</span>
                  {e.note ? <span className="block text-muted-foreground">{e.note}</span> : null}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel title="Money">
            <BuyShipChip status={status} />
            {r.total_minor ? (
              <dl className="mt-3 space-y-1 text-sm">
                {[["Item cost", r.item_cost_minor], ["Service fee", r.service_fee_minor], ["Shipping", r.shipping_minor], ["Duties estimate", r.duties_estimate_minor], ["Total", r.total_minor]].map(([l, v]) => (
                  <div key={l as string} className="flex justify-between"><dt>{l}</dt><dd className="font-mono">{formatMoney(Number(v ?? 0), cur)}</dd></div>
                ))}
              </dl>
            ) : <p className="mt-3 text-sm text-muted-foreground">Not quoted yet.</p>}
            <p className="mt-3 text-xs text-muted-foreground">
              {r.paid_at ? `Paid ${new Date(r.paid_at).toLocaleString("en-GB")} via ${r.payment_provider}.` : r.payment_reference ? "Customer opened checkout; awaiting provider confirmation." : "Unpaid."}
              {r.store_order_ref ? ` Store order ${r.store_order_ref}.` : ""}
              {r.inbound_tracking ? ` Inbound tracking ${r.inbound_tracking}.` : ""}
            </p>
            {shipment?.tracking_id ? <Link href={`/admin/shipments/${r.shipment_id}`} className="mt-2 inline-block font-mono text-sm text-blue-700 dark:text-highlight underline">{shipment.tracking_id}</Link> : null}
          </Panel>
          <Panel title="Deliver to">
            <p className="text-sm">{address.name} · {address.phone}<br />{address.line1}{address.line2 ? `, ${address.line2}` : ""}<br />{address.city}, {address.countryCode}</p>
          </Panel>
          {["requested", "quoted", "paid"].includes(status) ? (
            <Panel title="Cancel">
              <StaffCancel id={r.id} paid={Boolean(r.paid_at)} />
            </Panel>
          ) : null}
        </div>
      </div>
    </BizPage>
  );
}
