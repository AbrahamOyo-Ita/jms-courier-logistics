import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Lock } from "lucide-react";

/** Business portal page frame: navy header card, then content (matches admin and finance). */
export function BizPage({
  icon: Icon,
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-10">
      <header className="relative isolate overflow-hidden rounded-[28px] bg-navy-900 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-blue-600/30 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-widest text-gold-400 uppercase">
              <Icon className="size-3.5" aria-hidden /> {eyebrow}
            </span>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-100/80">{description}</p>
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      </header>
      {children}
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className = "",
  id,
}: {
  title?: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section aria-labelledby={id} className={`rounded-[24px] border bg-card p-5 shadow-sm sm:p-6 ${className}`}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id={id} className="font-display text-lg font-bold">
              {title}
            </h3>
            {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Kpi({ label, value, note, tone = "default" }: { label: string; value: React.ReactNode; note?: string; tone?: "default" | "good" | "warn" }) {
  return (
    <div className="rounded-[22px] border bg-card p-5 shadow-sm">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p
        className={`mt-2 font-display text-2xl font-bold tabular-nums sm:text-3xl ${tone === "good" ? "text-green-700" : tone === "warn" ? "text-amber-700" : ""}`}
      >
        {value}
      </p>
      {note ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

/** Shown when the signed-in member lacks the permission for this page. */
export function NoAccess({ what }: { what: string }) {
  return (
    <div className="mx-auto max-w-xl rounded-[24px] border bg-card p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-600">
        <Lock className="size-5" aria-hidden />
      </span>
      <h2 className="mt-4 font-display text-xl font-bold">You don&apos;t have access to {what}</h2>
      <p className="mt-2 text-sm text-muted-foreground">Ask your account owner to add the permission on the Team page.</p>
      <Link href="/biz" className="mt-5 inline-flex h-11 items-center rounded-xl border px-5 text-sm font-semibold">
        Back to dashboard
      </Link>
    </div>
  );
}

/** Shown when no business account is linked (or Supabase is not connected). */
export function NoBusiness() {
  return (
    <div className="mx-auto max-w-xl rounded-[24px] border bg-card p-8 text-center">
      <h2 className="font-display text-xl font-bold">No business account linked</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Sign in with a business account, or finish business sign-up to use this page.
      </p>
      <Link href="/signup/business" className="mt-5 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white">
        Open a business account
      </Link>
    </div>
  );
}

/** Vertical bars in the same style as the admin dashboard chart. */
export function BarColumns({
  data,
  label,
  format = (n: number) => String(n),
}: {
  data: { label: string; value: number }[];
  label: string;
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <div
        className="flex h-48 items-end gap-2 border-b border-border/70 pb-1 sm:gap-4"
        role="img"
        aria-label={`${label}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`}
      >
        {data.map((d) => (
          <div key={d.label} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
            <div
              className="w-full max-w-12 rounded-t-xl bg-gradient-to-t from-blue-700 to-blue-500 transition-opacity group-hover:opacity-85"
              style={{ height: `${Math.max(d.value ? 4 : 0, (d.value / max) * 100)}%` }}
            />
            <span className="pointer-events-none absolute -top-7 rounded-md bg-navy-900 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100">
              {format(d.value)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => (
          <span key={d.label} className="min-w-0 flex-1 truncate text-center text-[11px] font-medium text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}
