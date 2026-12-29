import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Siren } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { CASE_CATEGORY_LABEL } from "@/lib/transport/schemas";
import { addCaseNote, advanceCase } from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { CASE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Case" };

const NEXT: Record<string, string[]> = {
  open: ["assigned", "investigating", "closed"],
  assigned: ["investigating", "awaiting_response", "resolved"],
  investigating: ["awaiting_response", "resolved"],
  awaiting_response: ["investigating", "resolved"],
  resolved: ["closed", "investigating"],
  closed: [],
};
const OUTCOMES = ["no_action", "warning", "retraining", "suspension", "refund", "referred_to_authorities"];

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { live } = await transportStaffPage(CASE_PAGE_ROLES);
  if (!live) return <PreviewNote />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = adminDb();
  const { data: c } = await db
    .from("transport_cases")
    .select(
      "*,organizations(name),transport_drivers(id,full_name,phone,status),trips(id,reference,departure_at),transport_bookings(reference)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  const [{ data: events }, { data: reporter }] = await Promise.all([
    db
      .from("transport_case_events")
      .select("id,kind,body,status,storage_path,visible_to_customer,created_at,actor_id")
      .eq("case_id", id)
      .order("id"),
    c.user_id
      ? db.from("profiles").select("full_name,phone").eq("id", c.user_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const driver = c.transport_drivers as unknown as {
    id: string;
    full_name: string;
    phone: string;
    status: string;
  } | null;
  const trip = c.trips as unknown as { id: string; reference: string; departure_at: string } | null;
  const next = NEXT[c.status] ?? [];
  return (
    <BizPage
      icon={Siren}
      eyebrow={c.reference}
      title={`${c.kind === "safety_incident" ? "Safety incident" : "Complaint"}: ${CASE_CATEGORY_LABEL[c.category] ?? c.category}`}
      description={`Reported ${tripDateTime(c.created_at)} · severity ${c.severity} · ${c.status.replaceAll("_", " ")}`}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel title="What was reported">
            <p className="text-sm whitespace-pre-line">{c.description}</p>
            {c.occurred_at ? (
              <p className="mt-2 text-xs text-muted-foreground">Happened {tripDateTime(c.occurred_at)}</p>
            ) : null}
          </Panel>
          <Panel
            title="Case trail"
            description="Append-only. Internal notes are never shown to the passenger or operator."
          >
            <ol className="space-y-2 text-sm">
              {(events ?? []).map((e) => (
                <li key={e.id} className="rounded-xl bg-slate-50 p-3">
                  <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {e.kind.replaceAll("_", " ")}
                    {e.status ? ` → ${e.status.replaceAll("_", " ")}` : ""} · {tripDateTime(e.created_at)}
                    {e.kind === "note" ? (
                      <Chip tone="neutral">Internal</Chip>
                    ) : e.visible_to_customer ? (
                      <Chip tone="info">Passenger sees this</Chip>
                    ) : null}
                  </span>
                  {e.body ? <span className="mt-1 block whitespace-pre-line">{e.body}</span> : null}
                  {e.storage_path ? (
                    <span className="mt-1 block text-xs">Evidence attached: {e.storage_path.split("/").pop()}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel title="People and trip">
            <dl className="grid gap-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Reported by</dt>
                <dd>{reporter ? `${reporter.full_name ?? "Passenger"} · ${reporter.phone ?? ""}` : "–"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Operator</dt>
                <dd>{(c.organizations as unknown as { name: string } | null)?.name ?? "–"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Driver</dt>
                <dd>{driver ? `${driver.full_name} · ${driver.phone} · ${driver.status}` : "–"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Trip</dt>
                <dd>
                  {trip ? (
                    <Link
                      href={`/admin/transport/trips/${trip.id}`}
                      className="font-mono text-blue-700 dark:text-highlight hover:underline"
                    >
                      {trip.reference}
                    </Link>
                  ) : (
                    "–"
                  )}
                  {(c.transport_bookings as unknown as { reference: string } | null)?.reference
                    ? ` · booking ${(c.transport_bookings as unknown as { reference: string }).reference}`
                    : ""}
                </dd>
              </div>
              {c.outcome ? (
                <div>
                  <dt className="text-muted-foreground">Outcome</dt>
                  <dd className="font-semibold">
                    {c.outcome.replaceAll("_", " ")}
                    {c.outcome_note ? `: ${c.outcome_note}` : ""}
                  </dd>
                </div>
              ) : null}
            </dl>
          </Panel>
          {next.length ? (
            <Panel title="Move the case on">
              <ActionForm
                action={advanceCase}
                hidden={{ caseId: c.id }}
                submitLabel="Update case"
                fields={[
                  {
                    name: "status",
                    label: "New status",
                    type: "select",
                    required: true,
                    options: next.map((s) => ({ value: s, label: s.replaceAll("_", " ") })),
                  },
                  {
                    name: "outcome",
                    label: "Outcome (when resolving)",
                    type: "select",
                    options: OUTCOMES.map((o) => ({ value: o, label: o.replaceAll("_", " ") })),
                    hint: "Suspension takes the driver off all trips immediately.",
                  },
                  {
                    name: "note",
                    label:
                      "Note (for resolutions this is the outcome note; for 'awaiting response' it goes to the operator)",
                    type: "textarea",
                    wide: true,
                  },
                ]}
              />
            </Panel>
          ) : null}
          <Panel title="Add a note">
            <ActionForm
              action={addCaseNote}
              hidden={{ caseId: c.id }}
              submitLabel="Add"
              tone="secondary"
              resetOnSuccess
              fields={[
                { name: "body", label: "Note", type: "textarea", required: true, wide: true },
                { name: "toCustomer", label: "Send to the passenger (otherwise internal)", type: "checkbox" },
              ]}
            />
          </Panel>
        </div>
      </div>
    </BizPage>
  );
}
