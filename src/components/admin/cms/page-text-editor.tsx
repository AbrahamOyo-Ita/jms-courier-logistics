"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ImageUp, RotateCcw, Search } from "lucide-react";

import { confirmDialog } from "@/components/ui/confirm-dialog";
import type { TextItem, TextKind, TextPage } from "@/lib/cms/page-catalog";
import { SEO_DESCRIPTION, SEO_TITLE } from "@/lib/cms/page-keys";
import { problemWith, SEO_LIMITS } from "@/lib/cms/page-text-rules";
import { cn } from "@/lib/utils";
import { savePageTexts, uploadPagePhoto } from "@/server/actions/admin-page-text";

const KIND: Record<TextKind, string> = {
  heading: "Heading",
  text: "Text",
  label: "Label",
  button: "Button",
  list: "List",
  question: "Question",
  answer: "Answer",
  alt: "Photo description",
  image: "Photo",
};

/** `id` is what the change is saved under; for wording that is the built-in text itself. */
type Field = TextItem & { id: string; name?: string };
type Edit = { value: (f: Field) => string; set: (f: Field, v: string) => void; live: (f: Field) => string };

/**
 * One page, laid out as it reads: every text sits in its section, in page order, and is typed
 * over in place. Nothing reaches the site until Publish.
 */
export function PageTextEditor({
  page,
  saved,
  canSave,
  site,
  find,
}: {
  page: TextPage;
  saved: Record<string, string>;
  canSave: boolean;
  site: string;
  find: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [q, setQ] = React.useState(find);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = React.useTransition();

  const live = (f: Field) => (saved[f.id] ?? f.text).trim();
  const value = (f: Field) => draft[f.id] ?? live(f);
  const set = (f: Field, v: string) => {
    setMessage(null);
    setDraft((d) => {
      const next = { ...d };
      if (v === live(f)) delete next[f.id];
      else next[f.id] = v;
      return next;
    });
  };
  const edit: Edit = { value, set, live };
  const count = Object.keys(draft).length;

  React.useEffect(() => {
    if (!count) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [count]);

  const needle = q.trim().toLowerCase();
  const sections = page.sections
    .map((s) => ({
      ...s,
      fields: s.items
        .map((i): Field => ({ ...i, id: i.text }))
        .filter((f) => !needle || value(f).toLowerCase().includes(needle) || f.text.toLowerCase().includes(needle)),
    }))
    .filter((s) => s.fields.length);

  function publish() {
    start(async () => {
      const r = await savePageTexts({
        page: page.key,
        changes: Object.entries(draft).map(([original, v]) => ({ original, value: v })),
      });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) {
        setDraft({});
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-bold tracking-[-0.02em]">{page.label}</h3>
          {page.note && <p className="mt-1 text-sm text-muted-foreground">{page.note}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Find on this page</span>
            <Search aria-hidden className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find on this page"
              className="h-11 w-56 rounded-full border bg-card pr-4 pl-10 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30"
            />
          </label>
          {page.path && (
            <a
              href={page.path}
              target="_blank"
              className="inline-flex h-11 items-center gap-1.5 rounded-full border bg-card px-5 text-sm font-semibold text-blue-700 dark:text-highlight"
            >
              View page <ArrowUpRight className="size-4" />
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label="Sections of this page"
          className="flex [scrollbar-width:none] gap-1.5 overflow-x-auto lg:sticky lg:top-20 lg:max-h-[calc(100svh-7rem)] lg:flex-col lg:gap-0.5 lg:overflow-y-auto"
        >
          {page.seo && !needle && <SectionLink id="google" title="Google result" />}
          {sections.map((s) => (
            <SectionLink key={s.id} id={s.id} title={s.title} changed={s.fields.some((f) => f.id in draft)} />
          ))}
        </nav>

        <div className="space-y-5">
          {page.seo && !needle && <GoogleResult seo={page.seo} url={`${site}${page.path ?? ""}`} edit={edit} />}
          {sections.map((s) => (
            <section
              key={s.id}
              id={`s-${s.id}`}
              aria-label={s.title}
              className="scroll-mt-24 overflow-hidden rounded-[24px] border bg-card"
            >
              <h4 className="bg-muted px-5 py-3 text-sm font-semibold sm:px-6">{s.title}</h4>
              <div className="px-2 py-2 sm:px-3">
                {s.fields.map((f) =>
                  f.kind === "image" ? (
                    <PhotoField key={f.id} f={f} edit={edit} canSave={canSave} />
                  ) : (
                    <TextField key={f.id} f={f} edit={edit} />
                  ),
                )}
              </div>
            </section>
          ))}
          {!sections.length && (
            <p className="rounded-[24px] border bg-card p-6 text-sm text-muted-foreground">
              Nothing on this page says “{q}”.
            </p>
          )}
        </div>
      </div>

      {(count > 0 || message) && (
        <div className="sticky bottom-24 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-navy-950 px-5 py-3.5 text-white shadow-xl lg:bottom-5">
          <p role="status" className={cn("text-sm", message && !message.ok && "text-gold-400")}>
            {message?.text ?? `${count} ${count === 1 ? "change" : "changes"} not on the site yet`}
          </p>
          {count > 0 && (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={async () => {
                  const yes = await confirmDialog({
                    title: `Discard ${count} ${count === 1 ? "change" : "changes"}?`,
                    description: "The site stays as it is.",
                    confirmLabel: "Discard",
                    danger: true,
                  });
                  if (yes) {
                    setDraft({});
                    setMessage(null);
                  }
                }}
                className="h-11 rounded-full px-4 text-sm font-semibold text-white/80 hover:bg-white/10"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={pending || !canSave}
                onClick={publish}
                className="h-11 rounded-full bg-gold-400 px-6 text-sm font-bold text-navy-950 disabled:opacity-50"
              >
                {pending ? "Publishing…" : canSave ? "Publish" : "Sign in to publish"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SectionLink({ id, title, changed }: { id: string; title: string; changed?: boolean }) {
  return (
    <a
      href={`#s-${id}`}
      className="flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground max-lg:border max-lg:bg-card lg:rounded-xl"
    >
      <span className="max-w-40 truncate lg:max-w-none">{title}</span>
      {changed && (
        <span className="size-2 shrink-0 rounded-full bg-gold-500">
          <span className="sr-only">changed</span>
        </span>
      )}
    </a>
  );
}

/** The built-in wording and a way back to it, for anything that is no longer as built. */
function Original({ f, edit }: { f: Field; edit: Edit }) {
  if (edit.value(f) === f.text.trim()) return null;
  return (
    <div className="mt-1 flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3 text-xs text-muted-foreground">
      <p className="min-w-0 flex-1">
        {f.kind === "image" ? "This photo replaces the one the page was built with." : <>Was: {f.text.trim()}</>}
      </p>
      <button
        type="button"
        onClick={() => edit.set(f, f.text.trim())}
        className="inline-flex items-center gap-1 rounded font-semibold text-blue-700 dark:text-highlight"
      >
        <RotateCcw className="size-3" />
        Put back
      </button>
    </div>
  );
}

function TextField({ f, edit }: { f: Field; edit: Edit }) {
  const id = React.useId();
  const value = edit.value(f);
  const problem = value === edit.live(f) ? null : problemWith(f, value);
  const near = value.length > f.max * 0.85;
  return (
    <div
      className={cn(
        "grid gap-x-3 rounded-2xl px-2 py-1.5 sm:grid-cols-[7.5rem_minmax(0,1fr)]",
        value !== edit.live(f) && "bg-gold-100/60 dark:bg-gold-400/10",
      )}
    >
      <label htmlFor={id} className="px-2 pt-2 text-xs text-muted-foreground sm:pt-3">
        {f.name ?? KIND[f.kind]}
      </label>
      <div className="min-w-0 pb-1">
        <textarea
          id={id}
          rows={Math.max(1, Math.ceil(value.length / 78))}
          value={value}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-e` : undefined}
          onChange={(e) => edit.set(f, e.target.value.replace(/\s*\n\s*/g, " "))}
          className={cn(
            "block [field-sizing:content] w-full resize-none rounded-xl border border-transparent bg-transparent px-3 py-2 text-[15px] leading-relaxed outline-none hover:border-border focus-visible:border-blue-500 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-blue-500/25 aria-invalid:border-red-600",
            f.kind === "heading" && "font-display text-lg leading-snug font-bold",
            (f.kind === "question" || f.kind === "button") && "font-semibold",
          )}
        />
        {problem ? (
          <p id={`${id}-e`} role="alert" className="px-3 text-xs text-red-700 dark:text-red-400">
            {problem}
          </p>
        ) : (
          near && (
            <p className="px-3 text-xs text-muted-foreground">
              {value.length} of {f.max} characters
            </p>
          )
        )}
        <Original f={f} edit={edit} />
      </div>
    </div>
  );
}

function PhotoField({ f, edit, canSave }: { f: Field; edit: Edit; canSave: boolean }) {
  const id = React.useId();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const value = edit.value(f);
  return (
    <div
      className={cn(
        "grid gap-x-3 rounded-2xl px-2 py-2 sm:grid-cols-[7.5rem_minmax(0,1fr)]",
        value !== edit.live(f) && "bg-gold-100/60 dark:bg-gold-400/10",
      )}
    >
      <span className="px-2 pt-2 text-xs text-muted-foreground">{KIND.image}</span>
      <div>
        <div className="flex flex-wrap items-center gap-4 px-3">
          <span className="relative block h-24 w-40 overflow-hidden rounded-xl bg-muted">
            <Image src={value} alt="" fill sizes="160px" className="object-cover" />
          </span>
          <label
            htmlFor={id}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold focus-within:ring-2 focus-within:ring-blue-500",
              canSave ? "cursor-pointer hover:bg-muted" : "opacity-50",
            )}
          >
            <ImageUp className="size-4" />
            {busy ? "Uploading…" : "Change photo"}
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || !canSave}
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                setError(null);
                const form = new FormData();
                form.set("file", file);
                const r = await uploadPagePhoto(form);
                setBusy(false);
                if (r.ok && r.url) edit.set(f, r.url);
                else setError(r.message);
              }}
            />
          </label>
          <span className="text-xs text-muted-foreground">JPEG, PNG or WebP, up to 5 MB</span>
        </div>
        {error && (
          <p role="alert" className="mt-1 px-3 text-xs text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <Original f={f} edit={edit} />
      </div>
    </div>
  );
}

function GoogleResult({ seo, url, edit }: { seo: NonNullable<TextPage["seo"]>; url: string; edit: Edit }) {
  const title: Field = { id: SEO_TITLE, name: "Title", text: seo.title, kind: "heading", max: SEO_LIMITS.title };
  const description: Field = {
    id: SEO_DESCRIPTION,
    name: "Description",
    text: seo.description,
    kind: "text",
    max: SEO_LIMITS.description,
  };
  return (
    <section
      id="s-google"
      aria-label="Google result"
      className="scroll-mt-24 overflow-hidden rounded-[24px] border bg-card"
    >
      <h4 className="bg-muted px-5 py-3 text-sm font-semibold sm:px-6">Google result</h4>
      <div className="mx-5 mt-5 rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-slate-900/8 sm:mx-6">
        <p className="truncate text-sm text-slate-600">{url}</p>
        <p className="mt-1 truncate text-xl text-[#1a0dab]">{edit.value(title)}</p>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-700">{edit.value(description)}</p>
      </div>
      <div className="px-2 py-2 sm:px-3">
        <TextField f={title} edit={edit} />
        <TextField f={description} edit={edit} />
        <p className="px-4 pb-3 text-xs text-muted-foreground sm:pl-[9.25rem]">
          Titles read best up to 60 characters and descriptions up to 160. Google may still choose its own.
        </p>
      </div>
    </section>
  );
}
