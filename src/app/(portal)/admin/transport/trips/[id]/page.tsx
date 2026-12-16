import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { PreviewNote } from "@/components/transport/preview-note";
import { TripOpsView } from "@/components/transport/trip-ops-view";
import { staffRefundTicket } from "@/server/actions/transport-admin";
import { tripWithManifest } from "@/server/transport/driver-queries";
import { CASE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Trip" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { live } = await transportStaffPage(CASE_PAGE_ROLES);
  if (!live) return <PreviewNote />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await tripWithManifest(id);
  if (!data) notFound();
  const refundable = data.tickets.filter((t) => t.status === "valid");
  return (
    <div className="space-y-6">
      <TripOpsView data={data} isDriver={false} />
      {refundable.length ? (
        <div className="mx-auto max-w-[1280px] pb-10">
          <Panel
            title="Refund a ticket in full"
            description="For service failures or goodwill. The fare goes back to the passenger's wallet with no cancellation fee; the reason is audited."
          >
            <ul className="divide-y">
              {refundable.map((t) => (
                <li key={t.id} className="flex flex-wrap items-end gap-3 py-3">
                  <span className="w-48 text-sm">
                    <span className="font-mono font-semibold">{t.reference}</span>
                    <span className="block text-muted-foreground">
                      Seat {t.seat_label} · {t.passenger_name}
                    </span>
                  </span>
                  <div className="flex-1">
                    <ActionForm
                      action={staffRefundTicket}
                      hidden={{ ticketId: t.id }}
                      submitLabel="Refund"
                      tone="danger"
                      confirm={`Refund ${t.reference} in full?`}
                      fields={[{ name: "reason", label: "Reason", required: true }]}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}
