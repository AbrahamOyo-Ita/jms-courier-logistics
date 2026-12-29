import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Wallet } from "lucide-react";

import { BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { StatementBreakdown } from "@/components/transport/statement-breakdown";
import { formatMoney as fmt, type Currency } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { FINANCE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Settlement statement" };

const money = (minor: number, currency: string) => fmt(minor, currency as Currency);

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { live } = await transportStaffPage(FINANCE_PAGE_ROLES);
  const { id } = await params;
  const header = {
    icon: Wallet,
    eyebrow: "JMS Logistics & Transport",
    title: "Settlement statement",
    description: "Every booking on the statement, with what the customer paid and how it was split.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = adminDb();
  const { data: s } = await db.from("operator_settlements").select("*").eq("id", id).maybeSingle();
  if (!s) notFound();
  const { data: org } = await db.from("organizations").select("name").eq("id", s.operator_id).maybeSingle();
  return (
    <BizPage {...header} title={`${s.reference} · ${org?.name ?? ""}`}>
      <Link href="/admin/transport/finance" className="text-sm font-semibold text-blue-700 dark:text-highlight">
        ← Transport finance
      </Link>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Customers paid" value={money(Number(s.customer_paid_minor), s.currency)} />
        <Kpi label="Operator fare" value={money(Number(s.gross_minor), s.currency)} />
        <Kpi label="JMS commission" value={money(Number(s.commission_minor), s.currency)} />
        <Kpi label="Payable to operator" value={money(Number(s.net_minor), s.currency)} />
      </div>
      <Panel
        title="Status"
        description={`${s.status} · ${s.created_by ? "prepared by finance" : "created by the settlement cycle"} on ${tripDateTime(s.created_at)}${s.approved_at ? ` · approved ${tripDateTime(s.approved_at)}` : ""}${s.paid_at ? ` · paid ${tripDateTime(s.paid_at)} (${s.paid_reference})` : ""}`}
      >
        <p className="text-sm text-muted-foreground">
          Service charges on these bookings: {money(Number(s.service_charge_minor), s.currency)} (JMS revenue, not part
          of the operator fare). Refunds: {money(Number(s.refunded_minor), s.currency)}.
        </p>
      </Panel>
      <Panel title="Bookings">
        <StatementBreakdown operatorId={s.operator_id} settlementId={s.id} />
      </Panel>
    </BizPage>
  );
}
