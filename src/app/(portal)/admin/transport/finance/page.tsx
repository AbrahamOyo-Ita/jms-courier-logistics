import type { Metadata } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";

import { BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip, Empty } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { formatMoney as fmt, type Currency } from "@/lib/pricing/engine";

const formatMoney = (minor: number, currency: string) => fmt(minor, currency as Currency);
import { advanceSettlement, createSettlement, decideRefund } from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { FINANCE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Transport finance" };

const LINE_LABEL: Record<string, string> = {
  commission: "Commission",
  cancellation_fees: "Cancellation fees",
  service_charges: "Service charges",
};

/**
 * Departmental revenue straight from the ledger, operator balances due and the
 * settlement statements (prepare → approve by a second person → paid).
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { live, userId } = await transportStaffPage(FINANCE_PAGE_ROLES);
  const sp = await searchParams;
  const iso = (v: string | undefined) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v! : null);
  const to = iso(sp.to) ?? new Date().toISOString().slice(0, 10);
  const from = iso(sp.from) ?? `${to.slice(0, 8)}01`;
  const header = {
    icon: Wallet,
    eyebrow: "JMS Logistics & Transport",
    title: "Transport finance",
    description:
      "Revenue by department from the double-entry ledger, refunds awaiting approval, operator balances and settlement statements. A statement prepared by a person needs a second finance officer to approve it.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const db = adminDb();
  const [{ data: revenue }, { data: open }, { data: statements }, { data: operators }, { data: pending }] =
    await Promise.all([
      db.rpc("department_revenue", {
        p_from: new Date(`${from}T00:00:00+01:00`).toISOString(),
        p_to: new Date(Date.parse(`${to}T00:00:00+01:00`) + 86_400_000).toISOString(),
      }),
      db
        .from("transport_earnings")
        .select("operator_id,currency,gross_minor,commission_minor,net_minor")
        .is("settlement_id", null),
      db.from("operator_settlements").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("organizations").select("id,name").eq("kind", "transport_operator"),
      db
        .from("transport_refunds")
        .select(
          "id,reference,booking_id,currency,amount_minor,component,source,reason,created_at,transport_bookings(reference)",
        )
        .eq("status", "pending")
        .order("created_at")
        .limit(200),
    ]);
  const opName = new Map((operators ?? []).map((o) => [o.id, o.name]));
  const due = new Map<
    string,
    { operator: string; currency: string; gross: number; commission: number; net: number; trips: number }
  >();
  for (const e of open ?? []) {
    const k = `${e.operator_id}:${e.currency}`;
    const row = due.get(k) ?? {
      operator: e.operator_id,
      currency: e.currency,
      gross: 0,
      commission: 0,
      net: 0,
      trips: 0,
    };
    row.gross += Number(e.gross_minor);
    row.commission += Number(e.commission_minor);
    row.net += Number(e.net_minor);
    row.trips += 1;
    due.set(k, row);
  }
  const rev = (revenue ?? []) as { department: string; line: string; currency: string; amount_minor: number }[];
  const deptTotal = (dept: string, cur: string) =>
    rev.filter((r) => r.department === dept && r.currency === cur).reduce((s, r) => s + Number(r.amount_minor), 0);
  const currencies = [...new Set(rev.map((r) => r.currency))];
  return (
    <BizPage {...header}>
      <form className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          From
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="mt-1 block h-11 rounded-xl border bg-card px-3"
          />
        </label>
        <label className="text-sm">
          To
          <input type="date" name="to" defaultValue={to} className="mt-1 block h-11 rounded-xl border bg-card px-3" />
        </label>
        <button className="h-11 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white">Show</button>
      </form>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {currencies.length ? (
          currencies.flatMap((c) => [
            <Kpi key={`t${c}`} label={`Transport revenue (${c})`} value={formatMoney(deptTotal("transport", c), c)} />,
            <Kpi key={`l${c}`} label={`Logistics revenue (${c})`} value={formatMoney(deptTotal("logistics", c), c)} />,
          ])
        ) : (
          <Kpi label="Revenue in period" value="None recorded" />
        )}
      </div>
      <Panel
        title="Refunds awaiting approval"
        description="Approved refunds go to the customer's JMS wallet. Rejected ones stay with JMS and need a reason the customer can read."
      >
        {pending?.length ? (
          <ul className="divide-y text-sm">
            {pending.map((f) => (
              <li key={f.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-mono font-semibold">{f.reference}</span> · booking{" "}
                    <span className="font-mono">
                      {(f.transport_bookings as unknown as { reference: string } | null)?.reference}
                    </span>{" "}
                    · {f.component.replace("_", " ")} ·{" "}
                    {f.source === "customer" ? "customer cancelled" : `${f.source} cancelled`}
                    <span className="block text-xs text-muted-foreground">
                      {tripDateTime(f.created_at)}: {f.reason}
                    </span>
                  </span>
                  <span className="font-mono font-bold">{formatMoney(Number(f.amount_minor), f.currency)}</span>
                </div>
                <div className="mt-2 max-w-xl">
                  <ActionForm
                    action={decideRefund}
                    hidden={{ id: f.id }}
                    submitLabel="Record decision"
                    tone="secondary"
                    fields={[
                      {
                        name: "status",
                        label: "Decision",
                        type: "select",
                        required: true,
                        options: [
                          { value: "approved", label: "Approve: pay to wallet" },
                          { value: "rejected", label: "Reject: retain" },
                        ],
                      },
                      { name: "note", label: "Note (required to reject)" },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No refunds waiting" body="Refunds that need approval under their policy appear here." />
        )}
      </Panel>
      <Panel title="Revenue lines" description={`${from} to ${to}`}>
        {rev.length ? (
          <ul className="divide-y text-sm">
            {rev.map((r, i) => (
              <li key={i} className="flex justify-between py-2">
                <span className="capitalize">
                  {r.department} · {LINE_LABEL[r.line] ?? r.line.replaceAll("_", " ")}
                </span>
                <span className="font-mono">{formatMoney(Number(r.amount_minor), r.currency)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title="No revenue in this period"
            body="Commission is earned when trips complete; cancellation fees when tickets are cancelled."
          />
        )}
      </Panel>
      <Panel title="Due to operators" description="Completed-trip earnings not yet on a statement.">
        {due.size ? (
          <ul className="divide-y text-sm">
            {[...due.values()].map((d) => (
              <li key={`${d.operator}${d.currency}`} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex-1">
                  <span className="font-semibold">{opName.get(d.operator)}</span>
                  <span className="block text-muted-foreground">
                    {d.trips} bookings · gross {formatMoney(d.gross, d.currency)} · commission{" "}
                    {formatMoney(d.commission, d.currency)}
                  </span>
                </span>
                <span className="font-mono font-bold">{formatMoney(d.net, d.currency)}</span>
                <ActionForm
                  action={createSettlement}
                  hidden={{ operatorId: d.operator, currency: d.currency }}
                  submitLabel="Prepare statement"
                  tone="secondary"
                />
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing due" body="All completed-trip earnings are on statements." />
        )}
      </Panel>
      <Panel title="Statements">
        {statements?.length ? (
          <ul className="divide-y text-sm">
            {statements.map((s) => (
              <li key={s.id} className="py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/admin/transport/finance/${s.id}`}
                    className="font-mono font-semibold text-blue-700 underline-offset-2 hover:underline"
                  >
                    {s.reference}
                  </Link>
                  <span className="flex-1 text-muted-foreground">
                    {opName.get(s.operator_id)} · {s.trips} bookings · to {tripDateTime(s.period_end)}
                    {s.created_by ? "" : " · created by the settlement cycle"}
                    {s.paid_reference ? ` · transfer ${s.paid_reference}` : ""}
                  </span>
                  <span className="font-mono">{formatMoney(Number(s.net_minor), s.currency)}</span>
                  <Chip
                    tone={
                      s.status === "paid"
                        ? "success"
                        : s.status === "void"
                          ? "danger"
                          : s.status === "approved"
                            ? "info"
                            : "warning"
                    }
                  >
                    {s.status}
                  </Chip>
                </div>
                {s.status === "draft" ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {s.created_by === userId ? (
                      <p className="text-xs text-muted-foreground">
                        You prepared this statement; another finance officer must approve it.
                      </p>
                    ) : (
                      <ActionForm
                        action={advanceSettlement}
                        hidden={{ id: s.id, status: "approved" }}
                        submitLabel="Approve"
                        confirm={`Approve ${s.reference}?`}
                      />
                    )}
                    <ActionForm
                      action={advanceSettlement}
                      hidden={{ id: s.id, status: "void" }}
                      submitLabel="Void"
                      tone="danger"
                      confirm={`Void ${s.reference}? Its earnings return to 'due'.`}
                    />
                  </div>
                ) : s.status === "approved" ? (
                  <div className="mt-2 max-w-md">
                    <ActionForm
                      action={advanceSettlement}
                      hidden={{ id: s.id, status: "paid" }}
                      submitLabel="Mark paid"
                      fields={[{ name: "reference", label: "Bank transfer reference", required: true }]}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No statements yet" body="Prepare a statement from an operator's balance above." />
        )}
      </Panel>
    </BizPage>
  );
}
