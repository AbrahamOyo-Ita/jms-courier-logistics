"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, CircleDashed, Search } from "lucide-react";
import { setPlaceholderValue } from "@/server/actions/admin-placeholders";

export type TokenRow = { token: string; label: string; pages: string[]; files: string[]; value: string | null };
export type ListRow = { key: string; label: string; href: string; outstanding: number; total: number; note: string };

function TokenItem({ row }: { row: TokenRow }) {
  const router = useRouter();
  const [value, setValue] = React.useState(row.value ?? "");
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const id = React.useId();
  const dirty = value.trim() !== (row.value ?? "");
  const save = (next: string) => start(async () => {
    const r = await setPlaceholderValue({ token: row.token, value: next });
    setMessage({ ok: r.ok, text: r.message });
    if (r.ok) router.refresh();
  });
  const concretePages = row.pages.filter((p) => p.startsWith("/") && !p.includes(":"));
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${row.value ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-800"}`}>
          {row.value ? <Check className="size-3.5" /> : <CircleDashed className="size-3.5" />}
        </span>
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="block text-sm font-semibold first-letter:uppercase">{row.label}</label>
          <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {concretePages.map((p) => <Link key={p} href={p} target="_blank" className="inline-flex items-center gap-0.5 font-medium text-blue-700 dark:text-highlight">{p}<ArrowUpRight className="size-3" /></Link>)}
            {row.pages.filter((p) => !concretePages.includes(p)).map((p) => <span key={p}>{p === "CMS" ? "Content list" : p}</span>)}
          </p>
        </div>
      </div>
      <form className="mt-3 flex flex-col gap-2 pl-9 sm:flex-row" onSubmit={(e) => { e.preventDefault(); save(value.trim()); }}>
        <textarea id={id} value={value} onChange={(e) => setValue(e.target.value)} rows={value.length > 80 ? 3 : 1} maxLength={2000}
          placeholder="Type the real wording to show on the site"
          className="min-h-11 flex-1 rounded-xl border bg-background px-3 py-2.5 text-sm" />
        <div className="flex gap-2">
          <button disabled={pending || !dirty || !value.trim()} className="h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-40">{pending ? "Saving…" : "Save"}</button>
          {row.value && <button type="button" disabled={pending} onClick={() => { setValue(""); save(""); }} className="h-11 rounded-xl border px-4 text-sm font-semibold">Clear</button>}
        </div>
      </form>
      {message && <p role="status" className={`mt-2 pl-9 text-xs ${message.ok ? "text-green-700" : "text-red-700"}`}>{message.text}</p>}
    </li>
  );
}

export function PlaceholderGuide({ tokens, lists, canEdit }: { tokens: TokenRow[]; lists: ListRow[]; canEdit: boolean }) {
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<"todo" | "done" | "all">("todo");
  const done = tokens.filter((t) => t.value).length;
  const listOutstanding = lists.reduce((n, l) => n + l.outstanding, 0);
  const shown = tokens.filter((t) =>
    (filter === "all" || (filter === "done" ? t.value : !t.value)) &&
    (t.label + " " + t.pages.join(" ")).toLowerCase().includes(query.toLowerCase()));
  // Group by the first public page a token appears on.
  const groups = new Map<string, TokenRow[]>();
  for (const t of shown) {
    const key = t.pages.find((p) => p.startsWith("/")) ?? (t.pages[0] === "CMS" ? "Content lists" : "Shared across pages");
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const pct = tokens.length ? Math.round((done / tokens.length) * 100) : 100;

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[22px] border bg-card p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase">Wording and facts confirmed</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{done}<span className="text-lg text-muted-foreground"> / {tokens.length}</span></p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Placeholders confirmed">
            <div className="h-full rounded-full bg-blue-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="rounded-[22px] border bg-card p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase">Stand-in items in content lists</p>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums">{listOutstanding}</p>
          <p className="mt-1 text-xs text-muted-foreground">Logos, stats, photos, reviews, team and roles below.</p>
        </div>
        <div className="rounded-[22px] border bg-card p-5 text-sm text-muted-foreground">
          <p className="text-xs font-semibold text-muted-foreground uppercase">How it works</p>
          <p className="mt-2">Type the real wording and save. The public site shows it on the next page load. Until then visitors see a neutral sentence, or nothing. They never see an unfinished tag.</p>
        </div>
      </section>

      <section aria-labelledby="lists-heading" className="rounded-[24px] border bg-card p-5 sm:p-6">
        <h3 id="lists-heading" className="font-display text-lg font-bold">Content lists and live data</h3>
        <p className="mt-1 text-sm text-muted-foreground">These are edited in their own screens. An item stops being a placeholder as soon as it is saved with real content.</p>
        <ul className="mt-4 divide-y">
          {lists.map((l) => (
            <li key={l.key} className="flex flex-wrap items-center gap-3 py-3">
              <span className={`grid size-6 place-items-center rounded-full ${l.outstanding ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-700"}`}>
                {l.outstanding ? <CircleDashed className="size-3.5" /> : <Check className="size-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">{l.label}</strong>
                <span className="text-xs text-muted-foreground">{l.note}</span>
              </span>
              <span className="text-xs font-semibold tabular-nums">{l.outstanding ? `${l.outstanding} to replace` : "Done"}</span>
              <Link href={l.href} className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-bold text-blue-700 dark:text-highlight">Open<ArrowUpRight className="size-3.5" /></Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="tokens-heading" className="rounded-[24px] border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="tokens-heading" className="font-display text-lg font-bold">Wording and facts on the pages</h3>
            <p className="mt-1 text-sm text-muted-foreground">Every fact the site&apos;s pages still need, grouped by where it belongs.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search placeholders" className="h-10 w-52 rounded-xl border bg-background pr-3 pl-9 text-sm" />
            </div>
            <div className="flex rounded-xl border p-0.5" role="group" aria-label="Filter">
              {([["todo", `To do (${tokens.length - done})`], ["done", `Done (${done})`], ["all", "All"]] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
                  className={`h-9 rounded-lg px-3 text-xs font-bold ${filter === k ? "bg-navy-950 text-white" : ""}`}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        {!canEdit && <p className="mt-4 rounded-xl bg-muted p-3 text-sm">Connect Supabase and sign in as a content editor to save values.</p>}
        {[...groups.entries()].map(([page, rows]) => (
          <div key={page} className="mt-6">
            <h4 className="font-mono text-xs font-semibold tracking-wide text-slate-600 dark:text-foreground uppercase">{page}</h4>
            <ul className="divide-y">{rows.map((r) => <TokenItem key={r.token} row={r} />)}</ul>
          </div>
        ))}
        {shown.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{filter === "todo" ? "Everything here is confirmed." : "Nothing matches."}</p>}
      </section>
    </div>
  );
}
