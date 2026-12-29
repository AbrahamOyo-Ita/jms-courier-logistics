"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/pricing/engine";
import { setCreditLimit } from "@/server/actions/admin-finance";
import { SelectField } from "@/components/ui/form-fields";

type Currency = "NGN" | "GHS";
export type CreditRow = { id: string; name: string; status: string; country_code: string; limit_minor: number | null; currency: Currency | null; updated_at: string | null };

function toMinor(value: string) {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.replace(/,/g, "").trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}

export function CreditLimits({ rows }: { rows: CreditRow[] }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const shown = rows.filter((r) => r.name.toLowerCase().includes(query.toLowerCase()));

  async function save(row: CreditRow, form: FormData) {
    const limitMinor = toMinor(String(form.get("limit") ?? ""));
    if (limitMinor === null) { setMessage({ ok: false, text: "Enter the limit as a number with up to two decimals." }); return; }
    setBusy(row.id); setMessage(null);
    const r = await setCreditLimit({ organizationId: row.id, currency: form.get("currency"), limitMinor });
    setBusy(null); setMessage({ ok: r.ok, text: `${row.name}: ${r.message}` });
    if (r.ok) router.refresh();
  }

  return (
    <section className="rounded-[24px] border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold">Business accounts</h3>
          <p className="text-sm text-muted-foreground">Only KYB-approved businesses can be given credit. Set 0 to remove it.</p>
        </div>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search business" aria-label="Search business" className="h-10 w-64 rounded-xl border bg-background px-3 text-sm" />
      </div>
      {message && <p role="status" className={`mt-4 rounded-xl px-4 py-2.5 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
      <ul className="mt-4 divide-y">
        {shown.map((row) => (
          <li key={row.id} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{row.name}</p>
              <p className="text-xs text-muted-foreground"><span className="capitalize">{row.status}</span> · {row.country_code}
                {row.limit_minor != null && row.currency ? ` · current limit ${formatMoney(row.limit_minor, row.currency)}` : " · no credit"}</p>
            </div>
            <form action={(f) => save(row, f)} className="flex flex-wrap items-center gap-2">
              <SelectField name="currency" defaultValue={row.currency ?? (row.country_code === "GH" ? "GHS" : "NGN")} aria-label={`Currency for ${row.name}`} className="h-10 rounded-xl border bg-background px-2 text-sm"><option>NGN</option><option>GHS</option></SelectField>
              <input name="limit" inputMode="decimal" required defaultValue={row.limit_minor != null ? (row.limit_minor / 100).toFixed(2) : ""} placeholder="0.00" aria-label={`Credit limit for ${row.name}`} className="h-10 w-40 rounded-xl border bg-background px-3 font-mono text-sm" />
              <button disabled={busy === row.id || (row.status !== "approved" && row.limit_minor == null)} className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">{busy === row.id ? "Saving…" : "Save"}</button>
            </form>
          </li>
        ))}
        {shown.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">No business accounts{query ? " match your search" : " yet"}.</li>}
      </ul>
    </section>
  );
}
