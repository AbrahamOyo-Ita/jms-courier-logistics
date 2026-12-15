"use client";

import { useState, useTransition } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { payBalanceCharge } from "@/server/actions/balance";

export function PayBalanceButton({ chargeId, basePath, label }: { chargeId: string; basePath: "/app" | "/biz"; label: string }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMessage(null);
            const result = await payBalanceCharge({ chargeId, basePath });
            if (result.ok) window.location.assign(result.url);
            else setMessage(result.message);
          })
        }
        className="inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 pr-1.5 pl-5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:opacity-60"
      >
        {label}
        <span className="grid size-8 place-items-center rounded-full bg-gold-500 text-navy-950">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUpRight className="size-4" />}
        </span>
      </button>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
    </div>
  );
}
