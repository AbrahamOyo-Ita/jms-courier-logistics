import * as React from "react";
import Link from "next/link";
import { Check, SquareArrowOutUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Building blocks for every portal dashboard. One saturated "ink" surface per group leads
 * the eye; everything else is an outlined card or a soft tile. No hooks, so these render on
 * the server; charts live in ./charts.
 */

export function DashHead({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-bold tracking-tight text-balance sm:text-[1.75rem]">{title}</h2>
        {description ? <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

const ACTION = {
  primary: "bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500",
  gold: "bg-gold-500 text-navy-950 hover:bg-gold-400",
  outline: "border bg-canvas hover:border-blue-500 hover:text-blue-700 dark:hover:text-highlight",
} as const;

export function DashAction({
  href,
  icon: Icon,
  tone = "outline",
  children,
}: {
  href: string;
  icon?: LucideIcon;
  tone?: keyof typeof ACTION;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors",
        ACTION[tone],
      )}
    >
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </Link>
  );
}

const SURFACE = {
  line: "border bg-card",
  tile: "bg-tile",
  ink: "ink-panel",
} as const;

export function DashCard({
  title,
  href,
  hrefLabel,
  tone = "line",
  meta,
  live,
  className,
  bodyClassName,
  children,
}: {
  title: string;
  /** Opens the full page for this card from its corner icon. */
  href?: string;
  hrefLabel?: string;
  tone?: keyof typeof SURFACE;
  meta?: React.ReactNode;
  live?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const ink = tone === "ink";
  return (
    <section aria-labelledby={id} className={cn("flex min-w-0 flex-col rounded-[26px] p-5", SURFACE[tone], className)}>
      <div className={cn("flex min-h-9 items-center gap-2 border-b pb-3", ink ? "border-white/20" : "border-border")}>
        {live ? <span aria-hidden className="size-2.5 rounded-full bg-success ring-4 ring-success/15" /> : null}
        <h3 id={id} className="min-w-0 flex-1 truncate text-[0.95rem] font-bold">
          {title}
        </h3>
        {meta ? <span className={cn("text-xs", ink ? "text-white/80" : "text-muted-foreground")}>{meta}</span> : null}
        {href ? <OpenLink href={href} label={hrefLabel ?? `Open ${title.toLowerCase()}`} ink={ink} /> : null}
      </div>
      <div className={cn("flex-1 pt-4", bodyClassName)}>{children}</div>
    </section>
  );
}

function OpenLink({ href, label, ink }: { href: string; label: string; ink?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "-my-1 -mr-1.5 grid size-9 shrink-0 place-items-center rounded-xl transition-colors",
        ink ? "text-white hover:bg-white/15" : "text-blue-700 hover:bg-accent dark:text-highlight",
      )}
    >
      <SquareArrowOutUpRight className="size-[1.15rem]" aria-hidden />
    </Link>
  );
}

export type Stat = {
  label: string;
  value: React.ReactNode;
  note: string;
  href?: string;
  /** Use for figures that need someone to act. Always paired with the note, never colour alone. */
  alert?: boolean;
};

/** Width at which this many cards fit, so the scroll fade is no longer needed. */
const FITS: Record<number, string> = {
  3: "@min-[470px]:[mask-image:none] @min-[470px]:pr-4 md:@min-[470px]:pr-0",
  4: "@min-[640px]:[mask-image:none] @min-[640px]:pr-4 md:@min-[640px]:pr-0",
  5: "@min-[785px]:[mask-image:none] @min-[785px]:pr-4 md:@min-[785px]:pr-0",
};

/** Headline figures. Scrolls sideways when they don't fit. The first one leads, unless the page
 *  already opens with an ink panel (`lead={false}`). */
export function StatRail({
  stats,
  label = "Key figures",
  lead: hasLead = true,
}: {
  stats: Stat[];
  label?: string;
  lead?: boolean;
}) {
  return (
    <div className="@container -mx-4 md:mx-0">
      <ul
        aria-label={label}
        className={cn(
          "no-scrollbar flex snap-x scroll-px-4 gap-3 overflow-x-auto [mask-image:linear-gradient(90deg,#000_calc(100%-3rem),transparent)] px-4 pr-12 pb-1 md:scroll-px-0 md:gap-4 md:pl-0",
          FITS[stats.length] ?? FITS[5],
        )}
      >
        {stats.map((s, i) => {
          const lead = hasLead && i === 0;
          const body = (
            <>
              <span
                className={cn(
                  "flex items-center justify-between gap-3 border-b pb-2.5 text-sm font-semibold",
                  lead ? "border-white/20" : "border-border",
                )}
              >
                <span className="truncate">{s.label}</span>
                {s.href ? (
                  <SquareArrowOutUpRight
                    className={cn("size-4 shrink-0", lead ? "text-white" : "text-blue-700 dark:text-highlight")}
                    aria-hidden
                  />
                ) : null}
              </span>
              <span className="mt-3 flex h-8 items-center gap-2 font-display text-[2rem] leading-none font-bold tracking-tight tabular-nums">
                {s.value}
                {s.alert ? <span aria-hidden className="size-2.5 rounded-full bg-mark-alert" /> : null}
              </span>
              <span className={cn("mt-2.5 block text-xs", lead ? "text-white/80" : "text-muted-foreground")}>
                {s.note}
              </span>
            </>
          );
          const cls = cn(
            "block h-full rounded-[22px] p-4 transition-[border-color,filter]",
            lead ? "ink-panel" : "border bg-card",
            s.href && (lead ? "hover:brightness-110" : "hover:border-blue-500"),
          );
          return (
            <li key={s.label} className="min-w-36 flex-1 shrink-0 basis-36 snap-start">
              {s.href ? (
                <Link href={s.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export type WorkRow = { href: string; label: string; icon: LucideIcon; count: number | null };

/** A queue as a checklist: rows with work show a count, empty queues are ticked off. */
export function WorkList({ rows }: { rows: WorkRow[] }) {
  return (
    <ul className="space-y-1">
      {rows.map((r) => {
        const done = r.count === 0;
        return (
          <li key={r.href + r.label}>
            <Link
              href={r.href}
              className="-mx-2 flex min-h-11 items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-accent"
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full",
                  done ? "bg-secondary text-muted-foreground" : "bg-navy-900 text-white dark:bg-blue-700",
                )}
              >
                <r.icon className="size-4" />
              </span>
              <span className={cn("min-w-0 flex-1 truncate text-sm", done ? "text-muted-foreground" : "font-semibold")}>
                {r.label}
              </span>
              {done ? (
                <span className="grid size-6 place-items-center rounded-[7px] border text-muted-foreground">
                  <Check className="size-3.5" aria-hidden />
                  <span className="sr-only">Nothing waiting</span>
                </span>
              ) : (
                <span className="min-w-6 rounded-[7px] bg-gold-100 px-1.5 text-center text-xs leading-6 font-bold text-[#6b3f00] tabular-nums">
                  {r.count ?? "–"}
                  {r.count === null ? <span className="sr-only"> not available</span> : null}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** `count` is null when the figures have not loaded, which shows as a dash and never as 0. */
export type Stage = { label: string; count: number | null; icon: LucideIcon };

/** Every open parcel, placed on the leg of the trip it has reached. */
export function JourneyStrip({ stages, label }: { stages: Stage[]; label: string }) {
  const top = Math.max(0, ...stages.map((s) => s.count ?? 0));
  const busiest = top > 0 ? stages.findIndex((s) => s.count === top) : -1;
  return (
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className="-mx-5 no-scrollbar overflow-x-auto rounded-2xl px-5 pb-1"
    >
      <ol className="grid min-w-[570px]" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
        {stages.map((s, i) => {
          const lead = i === busiest;
          const empty = !s.count;
          return (
            <li key={s.label} className="relative flex flex-col items-center text-center">
              {i > 0 ? (
                <span
                  aria-hidden
                  className="absolute top-[22px] right-1/2 left-[-50%] h-1 bg-[repeating-linear-gradient(90deg,var(--border)_0_10px,transparent_10px_18px)]"
                />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "relative z-10 grid size-12 place-items-center rounded-full ring-[6px] ring-tile",
                  lead
                    ? "ink-panel"
                    : empty
                      ? "bg-secondary text-muted-foreground"
                      : "bg-[#d5e0fa] text-blue-800 dark:bg-[#22397a] dark:text-white",
                )}
              >
                <s.icon className="size-5" />
              </span>
              <span
                className={cn(
                  "mt-3 font-display text-2xl leading-none font-bold tabular-nums",
                  empty && "text-muted-foreground",
                )}
              >
                {s.count ?? "–"}
              </span>
              <span className="mt-1.5 px-1 text-xs text-muted-foreground">{s.label}</span>
              {lead ? (
                <span className="mt-2 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-bold text-[#6b3f00]">
                  Busiest
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Major section below the fold, separated by a rule and a brand-blue heading. */
export function DashSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="border-t pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 id={id} className="font-display text-xl font-bold tracking-tight text-blue-700 dark:text-highlight">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Empty card body: what will appear here, and what makes it appear. */
export function Quiet({
  title,
  children,
  icon: Icon,
}: {
  title: string;
  children?: React.ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex h-full min-h-32 flex-col items-center justify-center gap-1 px-4 py-6 text-center">
      {Icon ? (
        <span
          aria-hidden
          className="mb-2 grid size-11 place-items-center rounded-full bg-secondary text-muted-foreground"
        >
          <Icon className="size-5" />
        </span>
      ) : null}
      <p className="text-sm font-semibold">{title}</p>
      {children ? <p className="max-w-[36ch] text-sm text-muted-foreground">{children}</p> : null}
    </div>
  );
}

const TINTS = [
  "bg-[#d5e0fa] text-blue-800",
  "bg-gold-100 text-[#6b3f00]",
  "bg-[#dcebe6] text-green-800",
  "bg-[#e3e7f0] text-slate-900",
];

export function PersonDisc({ name, online }: { name: string; online?: boolean }) {
  const initials = name
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const tint = TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];
  return (
    <span
      aria-hidden
      className={cn("relative grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold", tint)}
    >
      {initials}
      {online ? (
        <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-card bg-success" />
      ) : null}
    </span>
  );
}
