import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export const FINANCE_SECTIONS = [
  { href: "/admin/finance", label: "Overview" },
  { href: "/admin/finance/refunds", label: "Refunds and adjustments" },
  { href: "/admin/finance/payouts", label: "Payouts" },
  { href: "/admin/finance/wallets", label: "Wallets and ledger" },
  { href: "/admin/finance/reconciliation", label: "Reconciliation" },
  { href: "/admin/finance/credit", label: "Credit limits" },
  { href: "/admin/finance/reports", label: "Reports" },
] as const;

export function FinanceNav({ active }: { active: string }) {
  return (
    <nav aria-label="Finance sections" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {FINANCE_SECTIONS.map((s) => (
        <Link
          key={s.href}
          href={s.href}
          aria-current={active === s.href ? "page" : undefined}
          className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
            active === s.href ? "bg-blue-700 text-white" : "border bg-card text-slate-700 dark:text-foreground hover:border-blue-500/40 hover:text-blue-700"
          }`}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}

export function FinanceShell({ active, icon: Icon, title, description, preview, children }: {
  active: string; icon: LucideIcon; title: string; description: string; preview?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1480px] space-y-6 pb-10">
      <header className="rounded-[28px] bg-navy-900 p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-gold-400"><Icon className="size-6" /></span>
        <h2 className="font-display text-3xl font-bold">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">{description}</p>
      </header>
      <FinanceNav active={active} />
      {preview && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Sign in with a finance staff account and connect Supabase to see live records.</p>}
      {children}
    </div>
  );
}

export function FinanceStat({ label, value, tone = "default" }: { label: string; value: React.ReactNode; tone?: "default" | "warn" | "good" }) {
  return (
    <div className="rounded-[22px] border bg-card p-5 shadow-sm">
      <p className="text-xs font-semibold text-muted-foreground uppercase">{label}</p>
      <p className={`mt-3 font-display text-2xl font-bold tabular-nums ${tone === "warn" ? "text-amber-700" : tone === "good" ? "text-green-700" : ""}`}>{value}</p>
    </div>
  );
}

export const statusTone: Record<string, string> = {
  requested: "bg-blue-50 text-blue-800",
  pending: "bg-amber-50 text-amber-900",
  processing: "bg-amber-50 text-amber-900",
  completed: "bg-green-50 text-green-800",
  paid: "bg-green-50 text-green-800",
  failed: "bg-red-50 text-red-800",
  cancelled: "bg-muted text-muted-foreground",
  waived: "bg-muted text-muted-foreground",
};

export function StatusChip({ status }: { status: string }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusTone[status] ?? "bg-muted text-muted-foreground"}`}>{status}</span>;
}
