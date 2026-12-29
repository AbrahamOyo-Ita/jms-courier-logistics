import { formatMoney as fmt, type Currency } from "@/lib/pricing/engine";
import { adminDb } from "@/server/db";

import { Chip, Empty } from "./chips";
import { tripDateTime } from "./format";

const money = (minor: number, currency: string) => fmt(minor, currency as Currency);

type Earning = {
  booking_id: string;
  trip_id: string;
  currency: string;
  customer_paid_minor: number;
  gross_minor: number;
  commission_minor: number;
  service_charge_minor: number;
  refunded_minor: number;
  fees_minor: number;
  net_minor: number;
  created_at: string;
};

/**
 * Client decision §7: per booking, what the customer paid, the operator fare, JMS
 * commission, service charges, refunds and the payable balance, plus the refund history.
 * Server component; callers have already checked the viewer may see this operator's
 * money (finance staff, or the operator's own admin).
 */
export async function StatementBreakdown({
  operatorId,
  settlementId,
}: {
  operatorId: string;
  /** A statement's lines; null for earnings not yet on a statement. */
  settlementId: string | null;
}) {
  const db = adminDb();
  let q = db
    .from("transport_earnings")
    .select(
      "booking_id,trip_id,currency,customer_paid_minor,gross_minor,commission_minor,service_charge_minor,refunded_minor,fees_minor,net_minor,created_at",
    )
    .eq("operator_id", operatorId)
    .order("created_at", { ascending: false })
    .limit(500);
  q = settlementId ? q.eq("settlement_id", settlementId) : q.is("settlement_id", null);
  const { data } = await q;
  const rows = (data ?? []) as Earning[];
  if (!rows.length) return <Empty title="No bookings" body="Completed-trip earnings appear here." />;
  const bookingIds = rows.map((r) => r.booking_id);
  const [{ data: bookings }, { data: refunds }] = await Promise.all([
    db.from("transport_bookings").select("id,reference").in("id", bookingIds),
    db
      .from("transport_refunds")
      .select("id,reference,booking_id,currency,amount_minor,component,source,status,reason,created_at,decided_at")
      .in("booking_id", bookingIds)
      .order("created_at"),
  ]);
  const ref = new Map((bookings ?? []).map((b) => [b.id, b.reference as string]));
  const sum = (k: keyof Earning) => rows.reduce((s, r) => s + Number(r[k]), 0);
  const cur = rows[0]!.currency;
  const cols: { k: keyof Earning; label: string }[] = [
    { k: "customer_paid_minor", label: "Customer paid" },
    { k: "service_charge_minor", label: "JMS service charges" },
    { k: "refunded_minor", label: "Refunded" },
    { k: "fees_minor", label: "Cancellation fees" },
    { k: "gross_minor", label: "Operator fare" },
    { k: "commission_minor", label: "JMS commission" },
    { k: "net_minor", label: "Payable to operator" },
  ];
  return (
    <div className="space-y-5">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <caption className="sr-only">Bookings on this statement</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 pr-3 font-medium">
                Booking
              </th>
              {cols.map((c) => (
                <th key={c.k} scope="col" className="py-2 pr-3 text-right font-medium">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.booking_id}>
                <td className="py-2 pr-3 font-mono text-xs">{ref.get(r.booking_id) ?? r.booking_id.slice(0, 8)}</td>
                {cols.map((c) => (
                  <td key={c.k} className="py-2 pr-3 text-right font-mono text-xs">
                    {money(Number(r[c.k]), r.currency)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t font-semibold">
              <th scope="row" className="py-2 pr-3 text-left">
                Total ({rows.length})
              </th>
              {cols.map((c) => (
                <td key={c.k} className="py-2 pr-3 text-right font-mono text-xs">
                  {money(sum(c.k), cur)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <section>
        <h3 className="text-sm font-semibold">Refund history</h3>
        {refunds?.length ? (
          <ul className="mt-2 divide-y text-sm">
            {refunds.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-mono text-xs">{f.reference}</span> · {ref.get(f.booking_id)} ·{" "}
                  {f.component.replace("_", " ")} ·{" "}
                  {f.source === "customer" ? "customer cancelled" : `${f.source} cancelled`}
                  <span className="block text-xs text-muted-foreground">
                    {tripDateTime(f.created_at)}: {f.reason}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-mono">{money(Number(f.amount_minor), f.currency)}</span>
                  <Chip tone={f.status === "approved" ? "success" : f.status === "rejected" ? "danger" : "warning"}>
                    {f.status}
                  </Chip>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">No refunds on these bookings.</p>
        )}
      </section>
    </div>
  );
}
