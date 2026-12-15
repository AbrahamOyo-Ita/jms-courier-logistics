"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Wallet } from "lucide-react";
import { majorToMinor } from "@/lib/finance/reconcile";
import { payCreditInvoice, topUpWallet } from "@/server/actions/biz-billing";

export function TopUpForm({ currency }: { currency: "NGN" | "GHS" }) {
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState("");
  const presets = currency === "NGN" ? [50_000, 100_000, 250_000] : [500, 1_000, 2_500];
  function submit(form: FormData) {
    const amountMinor = majorToMinor(String(form.get("amount") ?? ""));
    if (amountMinor === null || amountMinor < 100_00) return setMessage("Enter at least 100.00.");
    setMessage("");
    start(async () => {
      const r = await topUpWallet({ amountMinor });
      if (r.ok && r.url) window.location.assign(r.url);
      else setMessage(r.ok ? "" : r.message);
    });
  }
  return (
    <form action={submit} className="space-y-3">
      <label className="block text-sm font-medium">
        Amount ({currency})
        <input
          name="amount"
          inputMode="decimal"
          required
          placeholder={presets[1]!.toLocaleString("en-GB")}
          className="mt-1 h-12 w-full rounded-xl border bg-background px-3 font-mono text-lg"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={(e) => {
              const input = e.currentTarget.form?.elements.namedItem("amount") as HTMLInputElement | null;
              if (input) input.value = String(p);
            }}
            className="rounded-full border px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
          >
            {p.toLocaleString("en-GB")}
          </button>
        ))}
      </div>
      <button disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />} Top up by card or bank
      </button>
      {message ? (
        <p role="alert" className="text-sm text-red-700">
          {message}
        </p>
      ) : null}
    </form>
  );
}

export function PayInvoice({ invoiceId, canUseWallet }: { invoiceId: string; canUseWallet: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  function pay(method: "wallet" | "card") {
    start(async () => {
      const r = await payCreditInvoice({ invoiceId, method });
      if (r.ok && r.url) return window.location.assign(r.url);
      setMessage({ ok: r.ok, text: r.message ?? "" });
      if (r.ok) router.refresh();
    });
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending || !canUseWallet}
        onClick={() => pay("wallet")}
        className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50"
      >
        <Wallet className="size-3.5" aria-hidden /> From wallet
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => pay("card")}
        className="inline-flex h-9 items-center gap-1 rounded-lg bg-blue-700 px-3 text-xs font-bold text-white disabled:opacity-50"
      >
        <CreditCard className="size-3.5" aria-hidden /> Pay by card
      </button>
      {message ? (
        <span role="status" className={`text-xs ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </span>
      ) : null}
    </div>
  );
}
