import * as React from "react";

import { cn } from "@/lib/utils";

/** Rounded section container used across the account and admin security screens. */
export function SectionCard({
  id,
  icon,
  title,
  description,
  action,
  children,
  className,
}: {
  id?: string;
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("flex min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 shadow-soft md:p-7", className)}
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {icon ? (
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground [&_svg]:size-5"
            >
              {icon}
            </span>
          ) : null}
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={headingId} className="font-display text-lg font-bold tracking-tight md:text-xl">
              {title}
            </h2>
            {description ? <div className="text-sm text-muted-foreground">{description}</div> : null}
          </div>
        </div>
        {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** A short definition list row: label on the left, value on the right (stacks on mobile). */
export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-dashed py-3 last:border-b-0 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}
