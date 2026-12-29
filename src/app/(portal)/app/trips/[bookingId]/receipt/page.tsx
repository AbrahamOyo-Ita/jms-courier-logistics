import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Logo } from "@/components/brand/logo";
import { tripDateTime } from "@/components/transport/format";
import { PrintButton } from "@/components/transport/print-button";
import { formatMoney } from "@/lib/pricing/engine";
import { signedInUser } from "@/server/transport/context";
import { bookingForUser } from "@/server/transport/queries";

export const metadata: Metadata = { title: "Receipt" };

/** Transaction receipt (Phase 15). Printable; the browser's "Save as PDF" makes a PDF. */
export default async function Page({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(bookingId)) notFound();
  const user = await signedInUser();
  if (!user) notFound();
  const data = await bookingForUser(bookingId, user.id);
  if (!data) notFound();
  const { booking: b, trip, tickets, refunds } = data;
  const paidBack = refunds.filter((r) => r.status === "approved").reduce((n, r) => n + Number(r.amount_minor), 0);
  const awaiting = refunds.filter((r) => r.status === "pending").reduce((n, r) => n + Number(r.amount_minor), 0);
  const route = trip.transport_routes as { origin: { name: string }; destination: { name: string } };
  const c = b.currency as "NGN" | "GHS";
  const net = Number(b.total_minor) - paidBack;
  return (
    <article className="mx-auto max-w-2xl rounded-[24px] border bg-white p-8 text-slate-900 shadow-sm print:border-0 print:shadow-none">
      <header className="flex items-start justify-between gap-4 border-b pb-5">
        <Logo className="h-12 w-auto" />
        <div className="text-right text-sm">
          <p className="font-display text-xl font-bold">Receipt</p>
          <p className="font-mono">{b.reference}</p>
          <p className="text-slate-600">{tripDateTime(b.created_at)}</p>
        </div>
      </header>
      <section className="grid gap-4 py-5 text-sm sm:grid-cols-2">
        <div>
          <p className="text-slate-600">Billed to</p>
          <p className="font-semibold">{user.name || user.email}</p>
        </div>
        <div>
          <p className="text-slate-600">Journey</p>
          <p className="font-semibold">
            {route.origin.name} → {route.destination.name}
          </p>
          <p>
            {trip.reference as string} · {tripDateTime(trip.departure_at as string)}
          </p>
        </div>
      </section>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-slate-600">
            <th className="py-2 font-medium">Item</th>
            <th className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id} className="border-b">
              <td className="py-2">
                Ticket {t.reference}, seat {t.seat_label} ({t.passenger_name})
                {t.status === "cancelled" ? ", cancelled" : ""}
              </td>
              <td className="py-2 text-right font-mono">{formatMoney(Number(t.fare_minor), c)}</td>
            </tr>
          ))}
          {Number(b.luggage_fee_minor) ? (
            <tr className="border-b">
              <td className="py-2">Extra luggage ({(b.luggage_grams / 1000).toFixed(1)} kg)</td>
              <td className="py-2 text-right font-mono">{formatMoney(Number(b.luggage_fee_minor), c)}</td>
            </tr>
          ) : null}
          {Number(b.service_charge_minor) ? (
            <tr className="border-b">
              <td className="py-2">Service charges</td>
              <td className="py-2 text-right font-mono">{formatMoney(Number(b.service_charge_minor), c)}</td>
            </tr>
          ) : null}
          <tr className="font-bold">
            <td className="py-2">Paid from JMS wallet</td>
            <td className="py-2 text-right font-mono">{formatMoney(Number(b.total_minor), c)}</td>
          </tr>
          {paidBack ? (
            <tr>
              <td className="py-2">Refunded to JMS wallet</td>
              <td className="py-2 text-right font-mono">−{formatMoney(paidBack, c)}</td>
            </tr>
          ) : null}
          {awaiting ? (
            <tr>
              <td className="py-2">Refund awaiting approval (not yet paid)</td>
              <td className="py-2 text-right font-mono">{formatMoney(awaiting, c)}</td>
            </tr>
          ) : null}
          <tr className="border-t font-bold">
            <td className="py-2">Net paid</td>
            <td className="py-2 text-right font-mono">{formatMoney(net, c)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-6 text-xs text-slate-600">
        JMS Logistics &amp; Transport, a JMS Courier &amp; Logistics service · www.jmslogistics.com. Luggage collections
        and cargo are billed separately on their own shipment receipt.
      </p>
      <div className="mt-6 print:hidden">
        <PrintButton />
      </div>
    </article>
  );
}
