"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDownLeft, Banknote, Clock3, Wallet } from "lucide-react";
import { requestCompanyPayout, requestRiderPayout } from "@/server/actions/phase6";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

export type Earning = { id: string; amount_minor: number; currency: string; created_at: string; job_id: string };
export type Payout = { id: string; amount_minor: number; currency: string; status: string; created_at: string };
/** Balances from the double-entry ledger (my_earnings_balances). */
export type LedgerBalance = { currency: string; earned_minor: number; pending_minor: number; available_minor: number };
const format = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount / 100);

export function EarningsView({
  title,
  earnings,
  payouts,
  bankName,
  bankVerified,
  orgId,
  isAdmin = true,
  ledger,
}: {
  title: string;
  earnings: Earning[];
  payouts: Payout[];
  bankName: string | null;
  bankVerified: boolean;
  orgId?: string;
  isAdmin?: boolean;
  ledger?: LedgerBalance[];
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const currencies = [...new Set([...earnings.map((e) => e.currency), ...payouts.map((p) => p.currency)])] as (
    "NGN" | "GHS"
  )[];
  const balances = ledger
    ? ledger.map((b) => ({
        currency: b.currency as "NGN" | "GHS",
        earned: Number(b.earned_minor),
        pending: Number(b.pending_minor),
        available: Math.max(0, Number(b.available_minor)),
      }))
    : currencies.map((currency) => {
        const earned = earnings
          .filter((e) => e.currency === currency)
          .reduce((sum, e) => sum + Number(e.amount_minor), 0);
        const pending = payouts
          .filter((p) => p.currency === currency && (p.status === "requested" || p.status === "processing"))
          .reduce((sum, p) => sum + Number(p.amount_minor), 0);
        const paid = payouts
          .filter((p) => p.currency === currency && p.status === "paid")
          .reduce((sum, p) => sum + Number(p.amount_minor), 0);
        return { currency, earned: earned - paid, pending, available: Math.max(0, earned - paid - pending) };
      });
  async function request(form: FormData) {
    const currency = String(form.get("currency")) as "NGN" | "GHS";
    const amount = Number(form.get("amount"));
    const minor = Math.round(amount * 100);
    if (!Number.isSafeInteger(minor) || minor <= 0) {
      setMessage("Enter a valid amount.");
      return;
    }
    setBusy(true);
    setMessage("");
    const result = orgId
      ? await requestCompanyPayout(orgId, minor, currency)
      : await requestRiderPayout(minor, currency);
    setBusy(false);
    setMessage(result.ok ? "Payout request sent to finance for review." : result.message);
    if (result.ok) router.refresh();
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <motion.header
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[28px] bg-[#071c45] p-7 text-white sm:p-9"
      >
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <Wallet className="size-6" />
        </span>
        <p className="text-xs font-bold tracking-wider text-[#efc273] uppercase">Finance</p>
        <h2 className="mt-2 font-display text-3xl font-bold">{title}</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">
          Only completed jobs with an approved commission appear in your balance.
        </p>
      </motion.header>
      <div className="grid gap-3 sm:grid-cols-2">
        {balances.map((balance) => (
          <div key={balance.currency} className="rounded-[24px] border bg-card p-6">
            <p className="text-xs font-bold tracking-wider text-blue-700 dark:text-highlight uppercase">Available · {balance.currency}</p>
            <p className="mt-2 font-display text-3xl font-bold">{format(balance.available, balance.currency)}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {format(balance.earned, balance.currency)} on your earnings ledger
              {balance.pending > 0 ? ` · ${format(balance.pending, balance.currency)} awaiting payout` : ""}
            </p>
          </div>
        ))}
        {balances.length === 0 && (
          <div className="rounded-[24px] border border-dashed bg-card p-8 text-sm text-muted-foreground">
            No commission has been recorded for completed jobs yet.
          </div>
        )}
      </div>
      <section className="rounded-[24px] border bg-card p-6">
        <div className="flex items-center gap-2">
          <Banknote className="size-5 text-blue-700 dark:text-highlight" />
          <h3 className="font-display text-lg font-bold">Request a payout</h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {bankVerified
            ? `Verified bank account: ${bankName ?? "on file"}. Finance reviews each request before transfer.`
            : "A verified bank account is required before a payout request can be sent."}
        </p>
        {isAdmin && bankVerified && balances.some((balance) => balance.available > 0) ? (
          <form action={request} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium">
              Currency
              <SelectField name="currency" className="mt-1 h-11 rounded-xl border bg-background px-3">
                {balances
                  .filter((balance) => balance.available > 0)
                  .map((balance) => (
                    <option key={balance.currency}>{balance.currency}</option>
                  ))}
              </SelectField>
            </label>
            <label className="text-sm font-medium">
              Amount
              <NumberInput
                name="amount"
                min="0.01"
                step="0.01"
                required
                className="mt-1 h-11 w-40 rounded-xl border bg-background px-3"
              />
            </label>
            <button
              disabled={busy}
              className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              {busy ? "Sending…" : "Request payout"}
            </button>
          </form>
        ) : null}
        {!isAdmin && <p className="mt-3 text-xs text-muted-foreground">A company admin can request payouts.</p>}
        {message && (
          <p role="status" className="mt-3 text-sm">
            {message}
          </p>
        )}
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[24px] border bg-card p-5">
          <h3 className="font-display text-lg font-bold">Earnings history</h3>
          <div className="mt-3 divide-y">
            {earnings.map((e) => (
              <div key={e.id} className="flex items-center gap-3 py-3">
                <ArrowDownLeft className="size-4 text-emerald-700" />
                <span className="flex-1 text-sm">
                  Completed job
                  <br />
                  <span className="text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleString("en-GB")}
                  </span>
                </span>
                <strong className="text-sm">{format(Number(e.amount_minor), e.currency)}</strong>
              </div>
            ))}
            {earnings.length === 0 && <p className="py-6 text-sm text-muted-foreground">No earnings yet.</p>}
          </div>
        </section>
        <section className="rounded-[24px] border bg-card p-5">
          <h3 className="font-display text-lg font-bold">Payout requests</h3>
          <div className="mt-3 divide-y">
            {payouts.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-3">
                <Clock3 className="size-4 text-blue-700 dark:text-highlight" />
                <span className="flex-1 text-sm capitalize">
                  {p.status}
                  <br />
                  <span className="text-xs text-muted-foreground">
                    {new Date(p.created_at).toLocaleString("en-GB")}
                  </span>
                </span>
                <strong className="text-sm">{format(Number(p.amount_minor), p.currency)}</strong>
              </div>
            ))}
            {payouts.length === 0 && <p className="py-6 text-sm text-muted-foreground">No payout requests yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
