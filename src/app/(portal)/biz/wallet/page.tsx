import type { Metadata } from "next";
import { Wallet } from "lucide-react";

import { StatusChip } from "@/components/admin/finance/finance-shell";
import { BizPage, Kpi, NoAccess, NoBusiness, Panel } from "@/components/biz/biz-shell";
import { PayInvoice, TopUpForm } from "@/components/biz/wallet-actions";
import { formatMoney } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { getAccountBalances } from "@/server/merchant/booking";
import { getMerchantContext } from "@/server/merchant/context";
import {
  confirmCreditInvoicePayment,
  confirmWalletTopup,
  CREDIT_INVOICE_REFERENCE,
  TOPUP_REFERENCE,
} from "@/server/payments/confirm";

export const metadata: Metadata = { title: "Business wallet" };

const KIND_LABEL: Record<string, string> = {
  wallet_topup: "Top-up",
  shipment_booking: "Shipments booked",
  shipment_cancellation: "Cancelled shipment refunded",
  credit_invoice_payment: "Credit invoice paid",
  claim_payout: "Claim payout",
  manual_adjustment: "Adjustment by JMS",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ topup?: string; invoice?: string }> }) {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  if (!ctx.can("view_billing")) return <NoAccess what="billing" />;
  const { topup, invoice } = await searchParams;
  let notice: string | null = null;
  if (topup && TOPUP_REFERENCE.test(topup))
    notice = (await confirmWalletTopup(topup).catch(() => false))
      ? "Top-up received. Your balance is updated."
      : "We're waiting for the payment provider to confirm your top-up. Reload in a minute.";
  if (invoice && CREDIT_INVOICE_REFERENCE.test(invoice))
    notice = (await confirmCreditInvoicePayment(invoice).catch(() => false))
      ? "Invoice paid. Your credit line is restored."
      : "We're waiting for the payment provider to confirm the invoice payment.";

  const db = adminDb();
  const [balances, { data: wallet }, { data: invoices }, { data: topups }] = await Promise.all([
    getAccountBalances(ctx.org.id, ctx.currency),
    db.from("wallets").select("id").eq("organization_id", ctx.org.id).eq("currency", ctx.currency).maybeSingle(),
    db
      .from("credit_invoices")
      .select("id,number,period_start,period_end,currency,total_minor,status,due_at,paid_at")
      .eq("organization_id", ctx.org.id)
      .order("period_start", { ascending: false })
      .limit(24),
    db
      .from("wallet_topups")
      .select("id,amount_minor,currency,status,created_at")
      .eq("organization_id", ctx.org.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  let history: { id: number; amount: number; code: string; kind: string; at: string }[] = [];
  if (wallet) {
    const { data: accounts } = await db.from("ledger_accounts").select("id,code").eq("wallet_id", wallet.id);
    const code = new Map((accounts ?? []).map((a) => [a.id as string, a.code as string]));
    if (code.size) {
      const { data: entries } = await db
        .from("ledger_entries")
        .select("id,amount_minor,account_id,created_at,ledger_transactions(kind)")
        .in("account_id", [...code.keys()])
        .order("created_at", { ascending: false })
        .limit(50);
      history = (entries ?? []).map((e) => ({
        id: Number(e.id),
        amount: Number(e.amount_minor),
        code: code.get(e.account_id as string) ?? "balance",
        kind: (e.ledger_transactions as unknown as { kind: string } | null)?.kind ?? "",
        at: e.created_at as string,
      }));
    }
  }
  const open = (invoices ?? []).filter((i) => i.status === "issued");
  return (
    <BizPage
      icon={Wallet}
      eyebrow="Billing"
      title="Business wallet"
      description="Top up once and pay for single, bulk and API bookings instantly. Approved businesses can also book on credit and settle a monthly invoice."
    >
      {notice ? (
        <p role="status" className="rounded-2xl border bg-card p-4 text-sm">
          {notice}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Wallet balance" value={formatMoney(balances.balanceMinor, ctx.currency)} note="Sum of your ledger entries" />
        <Kpi
          label="Credit available"
          value={balances.creditLimitMinor ? formatMoney(balances.creditAvailableMinor, ctx.currency) : "—"}
          note={balances.creditLimitMinor ? `Limit ${formatMoney(balances.creditLimitMinor, ctx.currency)}` : "Ask JMS about post-paid credit"}
        />
        <Kpi
          label="Open invoices"
          value={open.length ? formatMoney(open.reduce((n, i) => n + Number(i.total_minor), 0), ctx.currency) : "None"}
          tone={open.some((i) => new Date(i.due_at) < new Date()) ? "warn" : "default"}
          note={open.length ? `${open.length} to pay` : "All settled"}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(300px,1fr)_minmax(0,1.5fr)]">
        <Panel title="Top up" description="Paid through a secure checkout; the balance updates once the provider confirms." id="topup">
          {ctx.org.status === "approved" ? (
            <TopUpForm currency={ctx.currency} />
          ) : (
            <p className="text-sm text-muted-foreground">Top-ups open once JMS approves your business account.</p>
          )}
          {topups?.length ? (
            <ul className="mt-5 divide-y border-t text-sm">
              {topups.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2">
                  <span className="text-muted-foreground">{new Date(t.created_at).toLocaleDateString("en-GB")}</span>
                  <span className="ml-auto font-mono">{formatMoney(Number(t.amount_minor), t.currency)}</span>
                  <StatusChip status={t.status === "verified" ? "completed" : t.status} />
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
        <Panel title="Credit invoices" description="Credit bookings are billed monthly, due 14 days after the month ends." id="invoices">
          {invoices?.length ? (
            <ul className="divide-y">
              {invoices.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="font-mono font-semibold">{i.number}</span>
                  <span className="text-muted-foreground">
                    {new Date(`${i.period_start}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })} ·
                    due {new Date(i.due_at).toLocaleDateString("en-GB")}
                  </span>
                  <span className="ml-auto font-mono font-semibold">{formatMoney(Number(i.total_minor), i.currency)}</span>
                  {i.status === "issued" ? <PayInvoice invoiceId={i.id} canUseWallet={balances.balanceMinor >= Number(i.total_minor)} /> : <StatusChip status={i.status} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No invoices. They appear here if you book on credit.</p>
          )}
        </Panel>
      </div>
      <Panel title="Ledger history" description="Every movement on your wallet and credit line, newest first." id="ledger">
        {history.length ? (
          <ul className="divide-y">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="w-28 text-muted-foreground">{new Date(h.at).toLocaleDateString("en-GB")}</span>
                <span className="font-medium">{KIND_LABEL[h.kind] ?? h.kind.replaceAll("_", " ")}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{h.code === "credit" ? "Credit line" : "Wallet"}</span>
                <span className={`ml-auto font-mono font-semibold ${h.amount < 0 ? "text-slate-800 dark:text-foreground" : "text-green-700"}`}>
                  {h.amount > 0 ? "+" : "−"}
                  {formatMoney(Math.abs(h.amount), ctx.currency)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No movements yet. Top up to start paying from the wallet.</p>
        )}
      </Panel>
    </BizPage>
  );
}
