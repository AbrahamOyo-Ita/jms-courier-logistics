"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { majorToMinor } from "@/lib/finance/reconcile";
import { topUpPersonalWallet } from "@/server/actions/transport-customer";

export function WalletTopUp() {
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState("");
  const presets = [5_000, 10_000, 25_000, 50_000];
  return (
    <form
      className="space-y-3"
      action={(form) => {
        const amountMinor = majorToMinor(String(form.get("amount") ?? ""));
        if (amountMinor === null || amountMinor < 100_00) return setMessage("Enter at least ₦100.");
        setMessage("");
        start(async () => {
          const r = await topUpPersonalWallet({ amountMinor, currency: "NGN" });
          if (r.ok) window.location.assign(r.url);
          else setMessage(r.message);
        });
      }}
    >
      <label className="block text-sm font-medium">
        Amount (NGN)
        <input
          name="amount"
          inputMode="decimal"
          required
          placeholder="10,000"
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
            ₦{p.toLocaleString("en-GB")}
          </button>
        ))}
      </div>
      <button
        disabled={pending}
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Continue to payment
      </button>
      {message ? (
        <p role="alert" className="text-sm text-red-700">
          {message}
        </p>
      ) : null}
    </form>
  );
}
