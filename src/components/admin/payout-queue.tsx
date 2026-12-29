"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Banknote } from "lucide-react";
import { processPartnerPayout } from "@/server/actions/partner-payouts";

export type PayoutQueueRow = {
  id: string;
  rider_id: string | null;
  partner_org_id: string | null;
  amount_minor: number;
  currency: string;
  status: string;
  created_at: string;
  provider_reference: string | null;
  last_error: string | null;
  beneficiary: string;
};

export function PayoutQueue({ rows }: { rows: PayoutQueueRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState("");
  async function process(id: string) {
    setBusy(id);
    setMessage("");
    const result = await processPartnerPayout(id);
    setBusy(null);
    setMessage(result.message);
    router.refresh();
  }
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <Link href="/admin/finance" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" />
        Finance
      </Link>
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <Banknote className="size-6" />
        </span>
        <h2 className="font-display text-3xl font-bold">Partner and rider payouts</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">
          Review earned balances and send approved requests to verified bank accounts.
        </p>
      </header>
      {message && (
        <p role="status" className="rounded-xl border bg-card p-4 text-sm">
          {message}
        </p>
      )}
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">Recent requests</h3>
        <div className="mt-4 divide-y">
          {rows.map((row) => (
            <article key={row.id} className="flex flex-wrap items-center gap-4 py-4">
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">{row.beneficiary}</strong>
                <span className="text-xs text-muted-foreground">
                  {row.rider_id ? "Rider" : "Courier company"} · {new Date(row.created_at).toLocaleString("en-GB")}
                </span>
                {row.last_error && <span className="mt-1 block text-xs text-red-700">{row.last_error}</span>}
              </span>
              <span className="font-mono text-sm font-bold">
                {new Intl.NumberFormat("en-GB", { style: "currency", currency: row.currency }).format(
                  Number(row.amount_minor) / 100,
                )}
              </span>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold capitalize">{row.status}</span>
              {["requested", "processing"].includes(row.status) && (
                <button
                  onClick={() => void process(row.id)}
                  disabled={busy === row.id}
                  className="h-10 rounded-xl bg-blue-700 px-4 text-xs font-bold text-white disabled:opacity-50"
                >
                  {row.status === "requested" ? "Send transfer" : "Verify / retry"}
                </button>
              )}
            </article>
          ))}
          {rows.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No payout requests in your scope.</p>
          )}
        </div>
      </section>
      <p className="text-xs text-muted-foreground">
        A request is marked paid only after Paystack confirms the transfer. Provider keys and a verified beneficiary
        account are required.
      </p>
    </div>
  );
}
