import type { Metadata } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";

import { BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { Chip, Empty } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { NoOperator } from "@/components/transport/no-operator";
import { StatementBreakdown } from "@/components/transport/statement-breakdown";
import { formatMoney } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";
import { currentOperator } from "@/server/transport/context";

export const metadata: Metadata = { title: "Settlements" };

const CYCLE_LABEL: Record<string, string> = {
  manual: "prepared by JMS finance on request",
  weekly: "weekly",
  fortnightly: "every two weeks",
  monthly: "monthly",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ statement?: string }> }) {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const selected = (await searchParams).statement;
  const db = adminDb();
  const [{ data: earnings }, { data: statements }, { data: terms }] = await Promise.all([
    db
      .from("transport_earnings")
      .select("gross_minor,commission_minor,net_minor,settlement_id,created_at,trips(reference)")
      .eq("operator_id", op.orgId)
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("operator_settlements")
      .select("*")
      .eq("operator_id", op.orgId)
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("transport_operators").select("settlement_cycle").eq("organization_id", op.orgId).maybeSingle(),
  ]);
  const shown = (statements ?? []).find((s) => s.id === selected);
  const open = (earnings ?? []).filter((e) => !e.settlement_id);
  const sum = (k: "gross_minor" | "commission_minor" | "net_minor") => open.reduce((s, e) => s + Number(e[k]), 0);
  return (
    <BizPage
      icon={Wallet}
      eyebrow={op.name}
      title="Settlements"
      description={`Fares are earned when a trip is completed. JMS deducts the commission in your agreement and pays the balance on each approved statement. Statements: ${CYCLE_LABEL[terms?.settlement_cycle ?? "manual"]}.`}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Fares earned (unsettled)" value={formatMoney(sum("gross_minor"), "NGN")} />
        <Kpi label="JMS commission" value={formatMoney(sum("commission_minor"), "NGN")} />
        <Kpi label="Due to you" value={formatMoney(sum("net_minor"), "NGN")} tone="good" />
      </div>
      <Panel title="Statements">
        {statements?.length ? (
          <ul className="divide-y text-sm">
            {statements.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                <Link
                  href={`?statement=${s.id}`}
                  className="font-mono font-semibold text-blue-700 dark:text-highlight underline-offset-2 hover:underline"
                >
                  {s.reference}
                </Link>
                <span className="flex-1 text-muted-foreground">
                  {s.trips} trips · up to {tripDateTime(s.period_end)}
                  {s.paid_reference ? ` · transfer ${s.paid_reference}` : ""}
                </span>
                <span className="font-mono">{formatMoney(Number(s.net_minor), s.currency)}</span>
                <Chip tone={s.status === "paid" ? "success" : s.status === "void" ? "danger" : "info"}>{s.status}</Chip>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title="No statements yet"
            body="JMS finance prepares statements from completed trips on the agreed settlement cycle."
          />
        )}
      </Panel>
      {shown ? (
        <Panel
          title={`Statement ${shown.reference}`}
          description="Every booking on the statement: what the customer paid, JMS service charges, refunds, your fare, JMS commission and what is payable to you."
        >
          <StatementBreakdown operatorId={op.orgId} settlementId={shown.id} />
        </Panel>
      ) : null}
      <Panel
        title="Not yet on a statement"
        description="Per-booking breakdown of completed trips. Service charges are JMS revenue and are not part of your fare."
      >
        <StatementBreakdown operatorId={op.orgId} settlementId={null} />
      </Panel>
    </BizPage>
  );
}
