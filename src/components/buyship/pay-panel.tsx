"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Wallet } from "lucide-react";
import { cancelBuyShipRequest, payBuyShip } from "@/server/actions/buy-ship";

export function BuyShipPay({ id, walletEnough, checkoutStarted }: { id: string; walletEnough: boolean; checkoutStarted: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const pay = (method: "card" | "wallet") =>
    start(async () => {
      const r = await payBuyShip({ id, method });
      if (r.ok && r.url) return window.location.assign(r.url);
      setMessage({ ok: r.ok, text: r.message ?? "" });
      if (r.ok) router.refresh();
    });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => pay("card")} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
          {checkoutStarted ? "Continue card payment" : "Pay by card or bank"}
        </button>
        {!checkoutStarted ? (
          <button type="button" disabled={pending || !walletEnough} onClick={() => pay("wallet")} className="inline-flex h-11 items-center gap-2 rounded-xl border px-5 text-sm font-semibold disabled:opacity-50">
            <Wallet className="size-4" aria-hidden /> Pay from JMS wallet
          </button>
        ) : null}
      </div>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}

export function BuyShipCancel({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState("");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-red-700 underline">
        Cancel this request
      </button>
    );
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await cancelBuyShipRequest({ id, reason });
          if (!r.ok) return setError(r.message);
          router.refresh();
        });
      }}
    >
      <label className="block text-sm font-medium">
        Why are you cancelling?
        <input required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm" />
      </label>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <div className="flex gap-2">
        <button disabled={pending} className="h-10 rounded-xl bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-60">Cancel request</button>
        <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl border px-4 text-sm font-semibold">Keep it</button>
      </div>
    </form>
  );
}
