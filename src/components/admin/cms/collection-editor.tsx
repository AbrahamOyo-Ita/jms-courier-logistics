"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, ImageUp, Pencil, Plus, Trash2, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import type { CmsCollection, CmsField } from "@/lib/cms/collections";
import { deleteCmsRow, importCmsSeed, moveCmsRow, saveCmsRow, setCmsLive, uploadCmsImage } from "@/server/actions/admin-cms";
import { DateField, SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";
import { confirmDialog } from "@/components/ui/confirm-dialog";

export type CmsRow = Record<string, unknown>;

const input = "mt-1 w-full rounded-xl border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-500";

function ImageField({ field, collection, value, onChange }: { field: CmsField; collection: string; value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const id = React.useId();
  return (
    <div className="sm:col-span-2">
      <p className="text-sm font-medium">{field.label}{field.required && " *"}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <div className="relative h-20 w-32 overflow-hidden rounded-xl border bg-slate-50">
          {value ? <Image src={value} alt="" fill sizes="128px" className="object-cover" /> : <span className="grid h-full place-items-center text-xs text-muted-foreground">No image</span>}
        </div>
        <label htmlFor={id} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted">
          <ImageUp className="size-4" />{busy ? "Uploading…" : "Upload"}
        </label>
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true); setError(null);
          const form = new FormData();
          form.set("collection", collection); form.set("file", file);
          const r = await uploadCmsImage(form);
          setBusy(false);
          if (r.ok && r.url) onChange(r.url); else setError(r.message);
          e.target.value = "";
        }} />
        {value && !field.required && <button type="button" onClick={() => onChange("")} className="text-sm font-semibold text-red-700">Remove</button>}
      </div>
      <input aria-label={`${field.label} address`} value={value} onChange={(e) => onChange(e.target.value)} placeholder="/images/… or uploaded file" className={`${input} mt-2 h-10 font-mono text-xs`} />
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

function RowForm({ c, row, preview, onDone }: { c: CmsCollection; row: CmsRow | null; preview: boolean; onDone: (message: string) => void }) {
  const [values, setValues] = React.useState<Record<string, unknown>>(() => Object.fromEntries(c.fields.map((f) => {
    const v = row?.[f.name];
    if (f.kind === "boolean") return [f.name, Boolean(v)];
    if (f.kind === "number" && f.decimal) return [f.name, typeof v === "number" ? v : ""];
    if (f.kind === "number") return [f.name, typeof v === "number" ? v : (f.min ?? 0)];
    if (f.kind === "money") return [f.name, v == null ? "" : (Number(v) / 100).toFixed(2)];
    if (f.kind === "select") return [f.name, typeof v === "string" ? v : f.options?.[0]?.value ?? ""];
    if (f.kind === "lines") return [f.name, Array.isArray(v) ? v : []];
    if (f.kind === "date") return [f.name, typeof v === "string" ? v.slice(0, 10) : f.required ? new Date().toISOString().slice(0, 10) : ""];
    return [f.name, typeof v === "string" ? v : ""];
  })));
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const set = (name: string, v: unknown) => setValues((prev) => ({ ...prev, [name]: v }));

  return (
    <form className="grid gap-3 rounded-2xl border border-blue-500/20 bg-blue-50/40 p-4 sm:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      // Money is typed in major units and sent as integer minor units, parsed as text (never floats).
      const payload: Record<string, unknown> = { ...values };
      for (const f of c.fields.filter((x) => x.kind === "money")) {
        const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(values[f.name] ?? "").replace(/,/g, "").trim());
        if (!m) { setError(`${f.label}: enter an amount with up to two decimals.`); return; }
        payload[f.name] = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
      }
      for (const f of c.fields.filter((x) => x.decimal && payload[x.name] === "")) payload[f.name] = null;
      start(async () => {
        setError(null);
        const r = await saveCmsRow({ collection: c.key, id: row ? String(row[c.idField]) : null, values: payload });
        if (r.ok) onDone(r.message); else setError(r.message);
      });
    }}>
      {c.fields.map((f) => {
        const id = `${c.key}-${f.name}`;
        if (f.kind === "image") return <ImageField key={f.name} field={f} collection={c.key} value={String(values[f.name] ?? "")} onChange={(v) => set(f.name, v)} />;
        if (f.kind === "boolean") return (
          <label key={f.name} className="flex items-start gap-3 rounded-xl bg-card p-3 text-sm sm:col-span-2">
            <input type="checkbox" checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} className="mt-0.5 size-4 accent-blue-700" />
            <span><span className="font-medium">{f.label}</span>{f.help && <span className="block text-xs text-muted-foreground">{f.help}</span>}</span>
          </label>);
        const wide = f.kind === "textarea" || f.kind === "lines" || (f.max ?? 0) > 100;
        return (
          <label key={f.name} htmlFor={id} className={`text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>
            {f.label}{f.required && " *"}
            {f.kind === "select" ? <SelectField id={id} value={String(values[f.name])} onChange={(e) => set(f.name, e.target.value)} className={`${input} h-11`}>
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>
              : f.kind === "money" ? <input id={id} inputMode="decimal" value={String(values[f.name])} required={f.required} placeholder="0.00" onChange={(e) => set(f.name, e.target.value)} className={`${input} h-11 font-mono`} />
              : f.kind === "textarea" ? <textarea id={id} value={String(values[f.name])} maxLength={f.max} required={f.required} onChange={(e) => set(f.name, e.target.value)} className={`${input} min-h-24 py-2`} />
              : f.kind === "lines" ? <textarea id={id} value={(values[f.name] as string[]).join("\n")} onChange={(e) => set(f.name, e.target.value.split("\n").map((l) => l.trim()).filter(Boolean))} className={`${input} min-h-28 py-2`} />
              : f.kind === "date" ? <DateField id={id} value={String(values[f.name])} required={f.required} onChange={(e) => set(f.name, e.target.value)} className="mt-1" />
              : f.kind === "number" ? <NumberInput id={id} value={String(values[f.name])} required={f.required} min={f.min} max={f.max} step={f.decimal ? "any" : undefined} by={f.decimal ? 0.001 : undefined} onChange={(e) => set(f.name, f.decimal && e.target.value === "" ? "" : Number(e.target.value))} className={`${input} h-11`} />
              : <input id={id} type="text" value={String(values[f.name])} maxLength={f.max} required={f.required} onChange={(e) => set(f.name, e.target.value)} className={`${input} h-11`} />}
            {f.help && <span className="mt-1 block text-xs font-normal text-muted-foreground">{f.help}</span>}
            {f.max && (f.kind === "text" || f.kind === "textarea") && <span className="mt-0.5 block text-right text-[11px] font-normal text-muted-foreground">{String(values[f.name]).length}/{f.max}</span>}
          </label>);
      })}
      {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={pending || preview} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "Saving…" : row ? "Save and publish" : `Create ${c.singular}`}</button>
        <button type="button" onClick={() => onDone("")} className="h-11 rounded-xl border bg-card px-5 text-sm font-semibold">Cancel</button>
      </div>
    </form>
  );
}

function SlideshowPreview({ slides }: { slides: CmsRow[] }) {
  const [i, setI] = React.useState(0);
  const reduced = React.useSyncExternalStore(
    (cb) => { const m = window.matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
  React.useEffect(() => {
    if (reduced || slides.length < 2) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % slides.length), 4000);
    return () => window.clearInterval(t);
  }, [reduced, slides.length]);
  if (!slides.length) return <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">No slides are switched on. The site keeps showing the launch slides until at least one is on.</p>;
  const s = slides[i % slides.length]!;
  return (
    <section aria-label="Slideshow preview" className="overflow-hidden rounded-[24px] border bg-navy-900">
      <div className="relative aspect-[21/9] min-h-56">
        <Image src={String(s.image)} alt={String(s.alt)} fill sizes="(min-width:1024px) 900px, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
          <span className="rounded-full border border-white/30 px-3 py-1 text-[11px] font-semibold tracking-wide uppercase">{String(s.eyebrow)}</span>
          <p className="mt-3 max-w-2xl font-display text-2xl leading-tight font-bold sm:text-3xl">{String(s.headline)}</p>
          <p className="mt-2 max-w-xl text-sm text-white/85">{String(s.sub)}</p>
        </div>
        {Boolean(s.placeholder) && <span className="absolute top-3 left-3 rounded-full bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-navy-950">PHOTO PLACEHOLDER</span>}
      </div>
      <div className="flex items-center justify-between px-4 py-3 text-sm text-white">
        <span className="font-mono text-xs">{String(i % slides.length + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
        <div className="flex gap-2">
          <button type="button" aria-label="Previous slide" onClick={() => setI((n) => (n - 1 + slides.length) % slides.length)} className="grid size-9 place-items-center rounded-full border border-white/25 hover:bg-white/10"><ChevronLeft className="size-4" /></button>
          <button type="button" aria-label="Next slide" onClick={() => setI((n) => (n + 1) % slides.length)} className="grid size-9 place-items-center rounded-full border border-white/25 hover:bg-white/10"><ChevronRight className="size-4" /></button>
        </div>
      </div>
    </section>
  );
}

export function CollectionEditor({ c, rows, hasSeed, preview }: { c: CmsCollection; rows: CmsRow[]; hasSeed: boolean; preview: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<string | "new" | null>(null);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = React.useTransition();
  const imageField = c.fields.find((f) => f.kind === "image")?.name;

  const act = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => {
    const r = await fn();
    setMessage({ ok: r.ok, text: r.message });
    router.refresh();
  });
  const done = (text: string) => { setEditing(null); if (text) setMessage({ ok: true, text }); router.refresh(); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={c.publicPath} target="_blank" className="inline-flex h-10 items-center gap-1.5 rounded-xl border bg-card px-4 text-sm font-semibold text-blue-700 dark:text-highlight">View on site <ArrowUpRight className="size-4" /></Link>
        {c.canCreate && rows.length > 0 && <button type="button" onClick={() => setEditing("new")} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white"><Plus className="size-4" />New {c.singular}</button>}
      </div>
      {message && <p role="status" className={`rounded-xl px-4 py-2.5 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>}

      {c.key === "hero-slides" && rows.length > 0 && <SlideshowPreview slides={rows.filter((r) => r.is_active)} />}

      {rows.length === 0 && editing !== "new" && (
        <section className="rounded-[24px] border bg-card p-6">
          <h3 className="font-display text-lg font-bold">{hasSeed ? "The site is showing its launch content" : `No ${c.singular} yet`}</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{hasSeed
            ? `Nothing has been saved for ${c.label.toLowerCase()} yet, so the site uses the content it launched with. Import it to start editing; adding a single new item without importing would replace all of it.`
            : `The site says there is nothing open. Add the first ${c.singular}; it stays hidden until you switch it on.`}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {hasSeed && <button type="button" disabled={pending} onClick={() => act(() => importCmsSeed({ collection: c.key }))} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "Importing…" : "Import launch content"}</button>}
            {c.canCreate && <button type="button" onClick={() => setEditing("new")} className={`h-11 rounded-xl px-5 text-sm font-semibold ${hasSeed ? "border" : "bg-blue-700 text-white"}`}>{hasSeed ? "Start empty" : `Add a ${c.singular}`}</button>}
          </div>
        </section>
      )}

      {editing === "new" && <RowForm c={c} row={null} preview={preview} onDone={done} />}

      {rows.length > 0 && (
        <ul className="divide-y rounded-[24px] border bg-card">
          {rows.map((row, index) => {
            const id = String(row[c.idField]);
            const live = c.liveField ? Boolean(row[c.liveField]) : true;
            return (
              <li key={id} className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  {imageField && (
                    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border bg-slate-50">
                      {row[imageField] ? <Image src={String(row[imageField])} alt="" fill sizes="80px" className="object-cover" /> : null}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{String(row[c.titleField] ?? id)}</p>
                    <p className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="font-mono">{id}</span>
                      {Boolean(row.placeholder) && <span className="rounded-full bg-amber-100 px-2 font-semibold text-amber-900">Placeholder</span>}
                      {Boolean(row.featured) && <span className="rounded-full bg-blue-100 px-2 font-semibold text-blue-800">Featured</span>}
                      {typeof row.employment_type === "string" && <span>{row.employment_type}, {String(row.location)}</span>}
                      {typeof row.closes_at === "string" && <span>{row.closes_at < new Date().toISOString().slice(0, 10) ? "Closed" : "Closes"} {new Date(`${row.closes_at}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span>}
                      {typeof row.category === "string" && <span>{row.category}</span>}
                      {typeof row.severity === "string" && <span className={`rounded-full px-2 font-semibold ${row.severity === "prohibited" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}>{row.severity}</span>}
                    </p>
                  </div>
                  {c.liveField && (
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <Switch checked={live} disabled={pending} onCheckedChange={(v) => act(() => setCmsLive({ collection: c.key, id, live: v }))} aria-label={`${c.liveLabel}: ${String(row[c.titleField])}`} />
                      <span className="w-16">{live ? c.liveLabel : "Hidden"}</span>
                    </label>
                  )}
                  <div className="flex gap-1">
                    {c.orderField && <>
                      <button type="button" aria-label="Move up" disabled={pending || index === 0} onClick={() => act(() => moveCmsRow({ collection: c.key, id, direction: "up" }))} className="grid size-9 place-items-center rounded-lg border disabled:opacity-30"><ArrowUp className="size-4" /></button>
                      <button type="button" aria-label="Move down" disabled={pending || index === rows.length - 1} onClick={() => act(() => moveCmsRow({ collection: c.key, id, direction: "down" }))} className="grid size-9 place-items-center rounded-lg border disabled:opacity-30"><ArrowDown className="size-4" /></button>
                    </>}
                    <button type="button" aria-label={editing === id ? "Close editor" : "Edit"} onClick={() => setEditing(editing === id ? null : id)} className="grid size-9 place-items-center rounded-lg border">{editing === id ? <X className="size-4" /> : <Pencil className="size-4" />}</button>
                    {c.canCreate && <button type="button" aria-label="Delete" disabled={pending} onClick={async () => { if (await confirmDialog({ title: `Delete this ${c.singular}?`, description: "This cannot be undone.", confirmLabel: "Delete", danger: true })) act(() => deleteCmsRow({ collection: c.key, id })); }} className="grid size-9 place-items-center rounded-lg border text-red-700"><Trash2 className="size-4" /></button>}
                  </div>
                </div>
                {editing === id && <div className="mt-4"><RowForm c={c} row={row} preview={preview} onDone={done} /></div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
