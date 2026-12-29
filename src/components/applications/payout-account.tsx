"use client";

import * as React from "react";
import { AlertTriangle, BadgeCheck, Info, Landmark } from "lucide-react";

import { bankVerifySchema, maskAccountNumber, type VerifiedPayout } from "@/lib/applications/bank";
import type { ApplicationResult } from "@/lib/applications/result";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export type BankOption = { code: string; name: string };

/**
 * Payout bank account with a live Paystack account-name check. The account name comes
 * from the bank, never from the applicant; a mismatch with the applicant's name is a
 * soft warning for the reviewer, not a block.
 */
export function PayoutAccount({
  banks,
  payout,
  onVerified,
  verify,
  live,
  holderLabel,
  locked,
}: {
  banks: BankOption[];
  payout: VerifiedPayout | null;
  onVerified: (p: VerifiedPayout) => void;
  verify: (input: {
    bankCode: string;
    bankName: string;
    accountNumber: string;
  }) => Promise<ApplicationResult<VerifiedPayout>>;
  live: boolean;
  /** "your name" or "your company's registered name". */
  holderLabel: string;
  locked?: boolean;
}) {
  const [bankCode, setBankCode] = React.useState<string | null>(payout?.bankCode ?? null);
  const [accountNumber, setAccountNumber] = React.useState(payout?.accountNumber ?? "");
  const [errors, setErrors] = React.useState<{ bankCode?: string; accountNumber?: string }>({});
  const [message, setMessage] = React.useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState(!payout);

  const options = React.useMemo(() => banks.map((b) => ({ value: b.code, label: b.name })), [banks]);
  const noBanks = banks.length === 0;

  const run = async () => {
    setMessage(null);
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? "";
    const parsed = bankVerifySchema.safeParse({ bankCode: bankCode ?? "", bankName, accountNumber });
    if (!parsed.success) {
      const e: typeof errors = {};
      for (const i of parsed.error.issues) {
        const k = i.path[0] === "accountNumber" ? "accountNumber" : "bankCode";
        e[k] ??= i.message;
      }
      setErrors(e);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const res = await verify(parsed.data);
      if (res.status === "ok") {
        onVerified(res.data);
        setEditing(false);
      } else if (res.status === "invalid") {
        setErrors({
          bankCode: res.fieldErrors.bankCode?.[0],
          accountNumber: res.fieldErrors.accountNumber?.[0],
        });
      } else if (res.status === "unavailable") {
        setMessage({ tone: "info", text: res.message });
      } else {
        setMessage({ tone: "error", text: res.message });
      }
    } catch {
      setMessage({ tone: "error", text: "We couldn't reach JMS. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  if (payout && !editing) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-4 rounded-[20px] border border-success/30 bg-success/[0.06] p-4 sm:p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-success/15 text-success">
            <BadgeCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-[0.12em] text-[#0f6b32] uppercase dark:text-[#5fd38a]">
              Verified with the bank
            </p>
            <p className="mt-1 text-lg font-semibold break-words">{payout.accountName}</p>
            <p className="text-sm text-muted-foreground">
              {payout.bankName} · <span className="font-mono">{maskAccountNumber(payout.accountNumber)}</span>
            </p>
          </div>
        </div>
        {!payout.namesMatch ? (
          <p className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-gold-100/60 p-3 text-sm text-[#7a4300]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            This account name doesn&apos;t look like {holderLabel}. You can still continue, but our reviewer may ask you
            to explain or use an account in {holderLabel}.
          </p>
        ) : null}
        {!locked ? (
          <Button type="button" variant="outline" className="w-fit" onClick={() => setEditing(true)}>
            Use a different account
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {noBanks ? (
        <p className="flex items-start gap-2 rounded-2xl border bg-accent/50 p-4 text-sm text-slate-700 dark:text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-blue-700 dark:text-highlight" aria-hidden />
          <span>
            Bank verification isn&apos;t switched on yet, so the bank list can&apos;t load. You can continue and finish
            this step later; your application can&apos;t be submitted without a verified payout account.
          </span>
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bank" required error={errors.bankCode}>
          {(f) => (
            <Combobox
              id={f.id}
              aria-describedby={f["aria-describedby"]}
              invalid={f.invalid}
              options={options}
              value={bankCode}
              onChange={setBankCode}
              placeholder={noBanks ? "Bank list unavailable" : "Choose your bank"}
              searchPlaceholder="Search banks…"
              emptyText="No bank matches that."
              disabled={noBanks || busy || locked}
            />
          )}
        </Field>
        <Field label="Account number" required error={errors.accountNumber} hint="10-digit NUBAN">
          {(f) => (
            <Input
              {...f}
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              placeholder="0123456789"
              className="font-mono tracking-wider"
              value={accountNumber}
              disabled={busy || locked}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
            />
          )}
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={run} loading={busy} disabled={noBanks || locked}>
          <Landmark aria-hidden /> Verify account
        </Button>
        {payout ? (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        ) : null}
      </div>
      {message ? (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={
            message.tone === "error"
              ? "rounded-2xl border border-danger/30 bg-danger/5 p-3 text-sm text-[#a51b1b] dark:text-[#f8a3a3]"
              : "rounded-2xl border bg-accent/50 p-3 text-sm text-slate-700 dark:text-muted-foreground"
          }
        >
          {message.text}
        </p>
      ) : null}
      {!live ? (
        <p className="text-xs text-muted-foreground">
          Account checks run when JMS accounts are live. Nothing you type here is sent anywhere yet.
        </p>
      ) : null}
    </div>
  );
}
