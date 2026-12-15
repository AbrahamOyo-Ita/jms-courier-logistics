"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, CircleDashed } from "lucide-react";

import type { MissingItem } from "@/lib/applications/missing";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

export type ReviewRow = { label: string; value: React.ReactNode; ok: boolean };
export type ReviewGroup<S extends string> = { step: S; title: string; rows: ReviewRow[] };

/** Read-back of every step with an Edit link, so applicants can check before submitting. */
export function ReviewSummary<S extends string>({
  groups,
  onEdit,
  locked,
}: {
  groups: ReviewGroup<S>[];
  onEdit: (step: S) => void;
  locked?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <section key={g.step} aria-label={g.title} className="rounded-[20px] border p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold">{g.title}</h3>
            {!locked ? (
              <button
                type="button"
                onClick={() => onEdit(g.step)}
                className="rounded-full px-2 py-1 text-sm font-medium text-highlight outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                Edit<span className="sr-only"> {g.title.toLowerCase()}</span>
              </button>
            ) : null}
          </div>
          <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
            {g.rows.map((r) => (
              <React.Fragment key={r.label}>
                <dt className="text-muted-foreground">{r.label}</dt>
                <dd className="flex min-w-0 items-start gap-1.5 break-words">
                  {r.ok ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  ) : (
                    <CircleDashed className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                  )}
                  <span className={cn("min-w-0", !r.ok && "text-[#8a4b00] dark:text-[#f5b453]")}>
                    {r.value}
                    {!r.ok ? <span className="sr-only"> (still needed)</span> : null}
                  </span>
                </dd>
              </React.Fragment>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** "Still needed" list with a jump to each step. Used for local checks and the database's answer. */
export function MissingList<S extends string>({
  title,
  items,
  onGo,
  tone = "warning",
}: {
  title: string;
  items: MissingItem[];
  onGo: (step: S) => void;
  tone?: "warning" | "danger";
}) {
  if (!items.length) return null;
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        "rounded-[20px] border p-4 sm:p-5",
        tone === "danger" ? "border-danger/30 bg-danger/5" : "border-warning/40 bg-gold-100/50 dark:bg-gold-100/5",
      )}
    >
      <p className="flex items-center gap-2 font-semibold">
        <AlertCircle
          className={cn("size-4", tone === "danger" ? "text-danger" : "text-[#8a4b00] dark:text-gold-400")}
          aria-hidden
        />
        {title}
      </p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {items.map((m) => (
          <li key={m.code}>
            {m.step ? (
              <button
                type="button"
                onClick={() => onGo(m.step as S)}
                className="group inline-flex items-center gap-1.5 rounded-md text-left text-sm font-medium text-highlight outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                {m.label}
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  aria-hidden
                />
              </button>
            ) : (
              <span className="text-sm">{m.label}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One consent statement: a large hit area, a link to the policy, and an announced error. */
export function ConsentItem({
  id,
  checked,
  onChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "flex items-start gap-3 rounded-2xl border p-4 transition-colors",
          checked ? "border-blue-700/40 bg-accent/40" : "bg-card",
          error && "border-danger/50",
        )}
      >
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(v) => onChange(v === true)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5"
        />
        <label htmlFor={id} className="text-sm leading-relaxed">
          {children}
        </label>
      </div>
      <p
        id={`${id}-error`}
        aria-live="polite"
        className={cn("px-1 text-xs font-medium text-danger", !error && "sr-only")}
      >
        {error ?? ""}
      </p>
    </div>
  );
}

export function PolicyLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} target="_blank" className="font-medium text-blue-700 underline dark:text-highlight-offset-4 hover:underline">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </Link>
  );
}
