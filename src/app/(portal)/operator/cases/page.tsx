import type { Metadata } from "next";
import { Siren } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip, Empty } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { NoOperator } from "@/components/transport/no-operator";
import { CASE_CATEGORY_LABEL } from "@/lib/transport/schemas";
import { operatorCaseResponse } from "@/server/actions/transport-ops";
import { adminDb } from "@/server/db";
import { currentOperator } from "@/server/transport/context";

export const metadata: Metadata = { title: "Cases" };

/** Complaints and incidents about this operator. JMS investigates; the operator responds. */
export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const { data: cases } = await db
    .from("transport_cases")
    .select(
      "id,reference,kind,category,severity,status,description,outcome,outcome_note,created_at,trips(reference),transport_drivers(full_name)",
    )
    .eq("operator_id", op.orgId)
    .order("created_at", { ascending: false })
    .limit(100);
  const ids = (cases ?? []).map((c) => c.id);
  const { data: events } = ids.length
    ? await db
        .from("transport_case_events")
        .select("case_id,kind,body,created_at")
        .in("case_id", ids)
        .neq("kind", "note")
        .order("id")
    : { data: [] };
  return (
    <BizPage
      icon={Siren}
      eyebrow={op.name}
      title="Complaints and incidents"
      description="JMS investigates every report. When JMS asks for your side, reply here; your response is part of the case record."
    >
      {cases?.length ? (
        cases.map((c) => (
          <Panel
            key={c.id}
            title={`${c.reference} · ${CASE_CATEGORY_LABEL[c.category] ?? c.category}`}
            description={`${c.kind === "safety_incident" ? "Safety incident" : "Complaint"} · ${tripDateTime(c.created_at)} · trip ${(c.trips as unknown as { reference: string } | null)?.reference ?? "–"} · driver ${(c.transport_drivers as unknown as { full_name: string } | null)?.full_name ?? "–"}`}
            action={
              <Chip
                tone={
                  c.status === "awaiting_response"
                    ? "danger"
                    : ["resolved", "closed"].includes(c.status)
                      ? "success"
                      : "warning"
                }
              >
                {c.status.replace("_", " ")}
              </Chip>
            }
          >
            <p className="text-sm whitespace-pre-line">{c.description}</p>
            <ol className="mt-3 space-y-2 text-sm">
              {(events ?? [])
                .filter((e) => e.case_id === c.id)
                .map((e, i) => (
                  <li key={i} className="rounded-xl bg-slate-50 p-2.5">
                    <span className="text-xs text-muted-foreground">
                      {e.kind.replaceAll("_", " ")} · {tripDateTime(e.created_at)}
                    </span>
                    {e.body ? <span className="block">{e.body}</span> : null}
                  </li>
                ))}
            </ol>
            {c.outcome ? (
              <p className="mt-3 text-sm font-semibold">
                Outcome: {c.outcome.replaceAll("_", " ")}
                {c.outcome_note ? `. ${c.outcome_note}` : ""}
              </p>
            ) : null}
            {!["resolved", "closed"].includes(c.status) ? (
              <div className="mt-4 border-t pt-4">
                <ActionForm
                  action={operatorCaseResponse}
                  hidden={{ caseId: c.id }}
                  submitLabel="Send response"
                  resetOnSuccess
                  fields={[{ name: "body", label: "Your response", type: "textarea", required: true }]}
                />
              </div>
            ) : null}
          </Panel>
        ))
      ) : (
        <Panel>
          <Empty title="No cases" body="Complaints and incidents passengers report about your trips appear here." />
        </Panel>
      )}
    </BizPage>
  );
}
