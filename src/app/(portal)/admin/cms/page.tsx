import Link from "next/link";
import { ArrowUpRight, FileText, ShieldAlert, Umbrella } from "lucide-react";
import { CMS_COLLECTIONS as ALL } from "@/lib/cms/collections";

const CMS_COLLECTIONS = ALL.filter((c) => c.group === "content");
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Content" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const live = session.kind === "user" && adminConfigured();
  const counts = live
    ? await Promise.all(CMS_COLLECTIONS.map(async (c) => {
        const result = await adminDb().from(c.table).select("*", { count: "exact", head: true });
        return result.error ? null : (result.count ?? 0);
      }))
    : CMS_COLLECTIONS.map(() => null);
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-navy-900 p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-gold-400"><FileText className="size-6" /></span>
        <h2 className="font-display text-3xl font-bold">Content</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">Edit what the public site shows. Changes are published straight away and recorded in the audit log. Only publish facts, figures, reviews and logos JMS can stand behind.</p>
      </header>
      {!live && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Sign in with a content editor account and connect Supabase to edit content.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {CMS_COLLECTIONS.map((c, i) => (
          <Link key={c.key} href={`/admin/cms/${c.key}`} className="group flex items-center gap-4 rounded-[22px] border bg-card p-5 shadow-sm transition hover:border-blue-500/40">
            <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><FileText className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">{c.label}</strong>
              <span className="text-xs text-muted-foreground">{counts[i] === null ? "Not connected" : counts[i] === 0 ? "Showing launch content" : `${counts[i]} items`}</span>
            </span>
            <ArrowUpRight className="size-4 text-blue-700 dark:text-highlight transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
          </Link>
        ))}
      </div>
      <h3 className="pt-2 font-display text-lg font-bold">Rules and options</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { href: "/admin/settings/prohibited-items", label: "Prohibited items", body: "What the booking screener blocks or sends for review.", icon: ShieldAlert },
          { href: "/admin/settings/insurance", label: "Insurance options", body: "Cover levels offered at checkout.", icon: Umbrella },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="group flex items-center gap-4 rounded-[22px] border bg-card p-5 shadow-sm transition hover:border-blue-500/40">
            <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><x.icon className="size-5" /></span>
            <span className="min-w-0 flex-1"><strong className="block text-sm">{x.label}</strong><span className="text-xs text-muted-foreground">{x.body}</span></span>
            <ArrowUpRight className="size-4 text-blue-700 dark:text-highlight" />
          </Link>
        ))}
      </div>
    </div>
  );
}
