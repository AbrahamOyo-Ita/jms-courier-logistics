import type { Metadata } from "next";
import { Users } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ApprovalChip, Empty, Stars } from "@/components/transport/chips";
import { DocChecklist, type DocRow } from "@/components/transport/doc-checklist";
import { DocumentUpload } from "@/components/transport/document-upload";
import { NoOperator } from "@/components/transport/no-operator";
import { aggregatePerformance, type RatingRow } from "@/lib/transport/ratings";
import { adminDb } from "@/server/db";
import { currentOperator, requiredDocumentsFor } from "@/server/transport/context";

export const metadata: Metadata = { title: "Drivers" };

export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const { data: drivers } = await db
    .from("transport_drivers")
    .select("id,full_name,phone,modes,licence_number,licence_expires_on,status,review_note")
    .eq("operator_id", op.orgId)
    .order("full_name");
  const ids = (drivers ?? []).map((d) => d.id);
  const [{ data: docs }, { data: required }, { data: ratings }, { data: trips }, { data: cases }] = ids.length
    ? await Promise.all([
        db
          .from("transport_documents")
          .select("id,subject_id,kind,status,expires_on,review_note,created_at")
          .eq("subject_type", "driver")
          .in("subject_id", ids),
        requiredDocumentsFor("driver", op.modes, op.countryCode).then((data) => ({ data })),
        db
          .from("trip_ratings")
          .select("driver_id,professionalism,punctuality,safety,cleanliness,service,overall")
          .in("driver_id", ids),
        db
          .from("trips")
          .select("id,driver_id,departure_at,status")
          .in("driver_id", ids)
          .eq("status", "completed")
          .limit(1000),
        db.from("transport_cases").select("driver_id,kind").in("driver_id", ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];
  return (
    <BizPage
      icon={Users}
      eyebrow={op.name}
      title="Drivers"
      description="Drivers apply on the JMS site and choose your company. JMS checks each licence and ID before they can drive; an expired licence takes them off trips."
    >
      <Panel>
        <p className="text-sm">
          Invite a driver: send them to <span className="font-mono font-semibold">/partners/apply/driver</span> and ask
          them to choose <span className="font-semibold">{op.name}</span>.
        </p>
      </Panel>
      {drivers?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {drivers.map((d) => {
            const perf = aggregatePerformance({
              ratings: ((ratings ?? []) as (RatingRow & { driver_id: string })[]).filter((r) => r.driver_id === d.id),
              trips: (trips ?? [])
                .filter((t) => t.driver_id === d.id)
                .map((t) => ({ departureAt: t.departure_at, departedAt: null })),
              cases: ((cases ?? []) as { driver_id: string; kind: "complaint" | "safety_incident" }[]).filter(
                (c) => c.driver_id === d.id,
              ),
            });
            const req = [
              ...new Map(
                (required ?? []).filter((r) => (d.modes as string[]).includes(r.mode)).map((r) => [r.kind, r]),
              ).values(),
            ];
            return (
              <Panel
                key={d.id}
                title={d.full_name}
                description={`${d.phone} · licence ${d.licence_number}, expires ${d.licence_expires_on}`}
                action={<ApprovalChip status={d.status} />}
              >
                <dl className="mb-3 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Rating</dt>
                    <dd>
                      <Stars value={perf.averages.overall} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Trips done</dt>
                    <dd className="font-mono">{perf.trips}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Complaints / incidents</dt>
                    <dd className="font-mono">
                      {perf.complaints} / {perf.incidents}
                    </dd>
                  </div>
                </dl>
                <DocChecklist
                  required={req}
                  docs={((docs ?? []) as (DocRow & { subject_id: string })[]).filter((x) => x.subject_id === d.id)}
                />
                {op.isAdmin ? (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">
                      Upload a document for this driver
                    </summary>
                    <div className="mt-3">
                      <DocumentUpload
                        subjectType="driver"
                        subjectId={d.id}
                        kinds={req.map((r) => ({ kind: r.kind, label: r.label, expires: r.expires }))}
                      />
                    </div>
                  </details>
                ) : null}
              </Panel>
            );
          })}
        </div>
      ) : (
        <Panel>
          <Empty
            title="No drivers yet"
            body="Drivers who apply and choose your company appear here for you and JMS to check."
          />
        </Panel>
      )}
    </BizPage>
  );
}
