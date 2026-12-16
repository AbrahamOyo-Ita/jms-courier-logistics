import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Siren } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { CaseMessage } from "@/components/transport/booking-panels";
import { Chip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { CASE_CATEGORY_LABEL } from "@/lib/transport/schemas";
import { adminDb } from "@/server/db";
import { signedInUser } from "@/server/transport/context";

export const metadata: Metadata = { title: "Report" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await signedInUser();
  if (!user) notFound();
  const db = adminDb();
  const { data: c } = await db.from("transport_cases").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!c) notFound();
  const { data: events } = await db
    .from("transport_case_events")
    .select("id,kind,body,status,created_at,actor_id")
    .eq("case_id", id)
    .eq("visible_to_customer", true)
    .order("id");
  return (
    <BizPage
      icon={Siren}
      eyebrow={c.kind === "safety_incident" ? "Safety incident" : "Complaint"}
      title={`Report ${c.reference}`}
      description={`${CASE_CATEGORY_LABEL[c.category] ?? c.category} · opened ${tripDateTime(c.created_at)}`}
    >
      <Panel
        title="Status"
        action={
          <Chip tone={["resolved", "closed"].includes(c.status) ? "success" : "warning"}>
            {c.status.replace("_", " ")}
          </Chip>
        }
      >
        <p className="text-sm whitespace-pre-line">{c.description}</p>
        {c.outcome_note ? (
          <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">
            <span className="font-semibold">Outcome: </span>
            {c.outcome_note}
          </p>
        ) : null}
      </Panel>
      <Panel title="Updates">
        {events?.length ? (
          <ol className="space-y-3 text-sm">
            {events.map((e) => (
              <li key={e.id} className={`rounded-xl p-3 ${e.actor_id === user.id ? "bg-slate-50" : "bg-blue-50"}`}>
                <p className="text-xs text-muted-foreground">
                  {e.actor_id === user.id ? "You" : "JMS"} · {tripDateTime(e.created_at)}
                </p>
                <p className="mt-1">
                  {e.kind === "evidence"
                    ? "Attachment added"
                    : e.kind === "status"
                      ? `Status: ${String(e.status).replace("_", " ")}${e.body ? `. ${e.body}` : ""}`
                      : e.body}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">No updates yet. We&apos;ll notify you when the team replies.</p>
        )}
        {c.status !== "closed" ? (
          <div className="mt-4 border-t pt-4">
            <CaseMessage caseId={c.id} />
          </div>
        ) : null}
      </Panel>
    </BizPage>
  );
}
