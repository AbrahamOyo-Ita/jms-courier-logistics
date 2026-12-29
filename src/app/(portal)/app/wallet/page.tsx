import type { Metadata } from "next";
import { Wallet } from "lucide-react";

import { BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { Empty } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { WalletTopUp } from "@/components/transport/wallet-topup";
import { formatMoney } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { confirmWalletTopup, TOPUP_REFERENCE } from "@/server/payments/confirm";
import { signedInUser } from "@/server/transport/context";
import { walletBalance } from "@/server/transport/queries";

export const metadata: Metadata = { title: "JMS wallet" };

const KIND: Record<string, string> = {
  wallet_topup: "Top-up",
  transport_fare: "Trip booked",
  transport_refund: "Trip refund",
  buy_shipment_payment: "Buy & Ship",
  buy_ship_payment: "Buy & Ship",
  buy_ship_refund: "Buy & Ship refund",
  shipment_booking: "Shipment booked",
  shipment_cancellation: "Shipment refund",
  claim_payout: "Claim payout",
  manual_adjustment: "Adjustment by JMS",
};

/** Personal wallet (A5 rule 7: the balance is the sum of ledger entries). Trips are paid from here. */
export default async function Page({ searchParams }: { searchParams: Promise<{ topup?: string }> }) {
  const { topup } = await searchParams;
  const user = await signedInUser();
  let notice: string | null = null;
  if (user && topup && TOPUP_REFERENCE.test(topup))
    notice = (await confirmWalletTopup(topup).catch(() => false))
      ? "Top-up received. Your balance is updated."
      : "We're waiting for the payment provider to confirm your top-up. Reload in a minute.";
  const balance = user ? await walletBalance(user.id, "NGN") : 0;
  let history: { amount: number; kind: string; at: string }[] = [];
  if (user) {
    const db = adminDb();
    const { data: wallet } = await db
      .from("wallets")
      .select("id")
      .eq("user_id", user.id)
      .eq("currency", "NGN")
      .maybeSingle();
    const { data: account } = wallet
      ? await db.from("ledger_accounts").select("id").eq("wallet_id", wallet.id).eq("code", "balance").maybeSingle()
      : { data: null };
    if (account) {
      const { data } = await db
        .from("ledger_entries")
        .select("amount_minor,created_at,ledger_transactions(kind)")
        .eq("account_id", account.id)
        .order("id", { ascending: false })
        .limit(50);
      history = (data ?? []).map((e) => ({
        amount: Number(e.amount_minor),
        kind: (e.ledger_transactions as unknown as { kind: string }).kind,
        at: e.created_at,
      }));
    }
  }
  return (
    <BizPage
      icon={Wallet}
      eyebrow="JMS wallet"
      title="Your wallet"
      description="Top up once and pay for trips and deliveries in one tap. Refunds come back here instantly."
    >
      {notice ? (
        <p role="status" className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900">
          {notice}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-4">
          <Kpi label="Balance" value={formatMoney(balance, "NGN")} />
          <Panel title="Top up" description="Pay by card, bank transfer or USSD through Paystack.">
            {user ? <WalletTopUp /> : <p className="text-sm text-muted-foreground">Sign in to top up.</p>}
          </Panel>
        </div>
        <Panel title="Activity">
          {history.length ? (
            <ul className="divide-y text-sm">
              {history.map((h, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    {KIND[h.kind] ?? h.kind.replaceAll("_", " ")}
                    <span className="block text-xs text-muted-foreground">{tripDateTime(h.at)}</span>
                  </span>
                  <span className={`font-mono ${h.amount > 0 ? "text-green-700" : ""}`}>
                    {h.amount > 0 ? "+" : "−"}
                    {formatMoney(Math.abs(h.amount), "NGN")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No activity yet" body="Top-ups, trip payments and refunds appear here." />
          )}
        </Panel>
      </div>
    </BizPage>
  );
}
