import Link from "next/link";
import { ArrowUpRight, BellRing, Building2, Rocket, Scale, Settings, ShieldAlert, Umbrella, Users } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";

export const metadata = { title: "System settings" };

const SECTIONS = [
  { href: "/admin/launch", label: "Launch readiness", body: "Provider keys, database checks and the business facts still marked placeholder.", icon: Rocket },
  { href: "/admin/settings/offices", label: "Offices and hubs", body: "Addresses, opening hours and map pins for every office, hub and drop-off point.", icon: Building2 },
  { href: "/admin/settings/prohibited-items", label: "Prohibited items", body: "Keywords the booking screener blocks or sends for review, with country overrides.", icon: ShieldAlert },
  { href: "/admin/settings/compliance", label: "Compliance and fees", body: "Buy & Ship service fee and the identity-check threshold for international senders.", icon: Scale },
  { href: "/admin/settings/insurance", label: "Insurance options", body: "Cover levels and premiums, stored for when checkout offers insurance.", icon: Umbrella },
  { href: "/admin/notification-templates", label: "Notification templates", body: "Push, SMS and email wording for each tracking milestone.", icon: BellRing },
  { href: "/admin/staff", label: "Staff and roles", body: "Invite staff, assign roles and scopes, enforce two-factor sign-in.", icon: Users },
];

export default async function Page() {
  await requireStaffPage(["super_admin"]);
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-navy-900 p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-gold-400"><Settings className="size-6" /></span>
        <h2 className="font-display text-3xl font-bold">System settings</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">Rules and configuration that apply across the platform. Every change is recorded in the audit log.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map((x) => (
          <Link key={x.href} href={x.href} className="group flex items-center gap-4 rounded-[22px] border bg-card p-5 shadow-sm transition hover:border-blue-500/40">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><x.icon className="size-5" /></span>
            <span className="min-w-0 flex-1"><strong className="block text-sm">{x.label}</strong><span className="text-xs text-muted-foreground">{x.body}</span></span>
            <ArrowUpRight className="size-4 text-blue-700 dark:text-highlight" />
          </Link>
        ))}
      </div>
    </div>
  );
}
