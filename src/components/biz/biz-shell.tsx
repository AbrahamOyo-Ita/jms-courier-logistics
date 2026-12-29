import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Lock } from "lucide-react";

/**
 * Page frame for portal sub-pages: one ink banner, then content. Portal home pages use
 * DashHead and the cards in components/dashboard instead.
 */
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
    <div className="mx-auto max-w-[1280px] space-y-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-5 rounded-[26px] ink-panel p-5 sm:p-7">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-sm font-semibold text-gold-400">
            <Icon className="size-4" aria-hidden /> {eyebrow}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-[2rem]">{title}</h2>
          <p className="mt-1.5 text-sm leading-6 text-white/85">{description}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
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
    <section aria-labelledby={id} className={`rounded-[26px] border bg-card p-5 sm:p-6 ${className}`}>
      {title ? (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b pb-3.5">
          <div>
            <h3 id={id} className="text-base font-bold">
              {title}
            </h3>
            {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Kpi({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  note?: string;
  tone?: "default" | "good" | "warn";
}) {
  return (
    <div className="rounded-[22px] border bg-card p-4">
      <p className="border-b pb-2.5 text-sm font-semibold">{label}</p>
      <p
        className={`mt-3 font-display text-2xl leading-none font-bold tracking-tight tabular-nums sm:text-[1.9rem] ${tone === "good" ? "text-[#0f6b32] dark:text-[#9be3b6]" : tone === "warn" ? "text-[#8a4b00] dark:text-[#f5b453]" : ""}`}
      >
        {value}
      </p>
      {note ? <p className="mt-2.5 text-xs text-muted-foreground">{note}</p> : null}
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
      <p className="mt-2 text-sm text-muted-foreground">
        Ask your account owner to add the permission on the Team page.
      </p>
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
      <Link
        href="/signup/business"
        className="mt-5 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
      >
        Open a business account
      </Link>
    </div>
  );
}
