import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Code2, Shield, Users, Wallet } from "lucide-react";

import { NoBusiness } from "@/components/biz/biz-shell";
import { AccountOverview, type AccountLink } from "@/components/portal/account-overview";
import { adminDb } from "@/server/db";
import { getMerchantContext } from "@/server/merchant/context";

export const metadata: Metadata = { title: "Account" };

const STATUS: Record<string, string> = {
  approved: "Approved",
  draft: "Verification not submitted",
  submitted: "Awaiting JMS review",
  rejected: "Not approved",
  suspended: "Suspended",
};

export default async function Page() {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  const { data: org } = await adminDb().from("organizations").select("name,country_code,status,created_at").eq("id", ctx.org.id).single();
  const links: AccountLink[] = [
    { href: "/biz/verification", label: "Business verification", description: "Registration documents and approval status.", icon: BadgeCheck },
    ...(ctx.can("view_billing") ? [{ href: "/biz/wallet", label: "Wallet and invoices", description: "Balance, top-ups, credit and monthly invoices.", icon: Wallet }] : []),
    { href: "/biz/team", label: "Team", description: "Members and their permissions.", icon: Users },
    ...(ctx.can("manage_api") ? [{ href: "/biz/developers", label: "Developers", description: "API keys, webhooks and request logs.", icon: Code2 }] : []),
    { href: "/account/security", label: "Your sign-in and security", description: "Password, two-step verification and devices.", icon: Shield },
  ];
  return (
    <AccountOverview
      title={org?.name ?? ctx.org.name}
      details={[
        { label: "Status", value: STATUS[org?.status ?? ctx.org.status] ?? org?.status ?? ctx.org.status },
        { label: "Country", value: org?.country_code ?? ctx.org.country_code },
        { label: "Billing currency", value: ctx.currency },
        { label: "Your role", value: ctx.role === "merchant_owner" ? "Owner" : "Team member" },
        { label: "Signed in as", value: ctx.email ?? "Not set" },
        { label: "Customer since", value: org?.created_at ? new Date(org.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "—" },
      ]}
      links={links}
    >
      {ctx.org.status !== "approved" ? (
        <p role="status" className="rounded-2xl border bg-card p-4 text-sm">
          Some features (live API keys, credit and top-ups) open once JMS approves your business.{" "}
          <Link href="/biz/verification" className="font-semibold text-blue-700 dark:text-highlight underline">
            Check verification
          </Link>
        </p>
      ) : null}
    </AccountOverview>
  );
}
