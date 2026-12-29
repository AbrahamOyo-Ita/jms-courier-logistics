import type { Metadata } from "next";
import { IdCard } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ApprovalChip, Empty } from "@/components/transport/chips";
import { DocumentUpload } from "@/components/transport/document-upload";
import { adminDb } from "@/server/db";
import { driverFor, driverRequiredDocuments, signedInUser } from "@/server/transport/context";

export const metadata: Metadata = { title: "Driver profile" };

export default async function Page() {
  const user = await signedInUser();
  const driver = user ? await driverFor(user.id) : null;
  if (!driver)
    return (
      <BizPage icon={IdCard} eyebrow="Driver" title="Profile" description="Your licence, documents and approval.">
        <Panel>
          <Empty title="No driver profile" body="Apply as a driver to drive for a JMS transport operator." />
        </Panel>
      </BizPage>
    );
  const db = adminDb();
  const [{ data: docs }, { data: required }] = await Promise.all([
    db
      .from("transport_documents")
      .select("id,kind,status,expires_on,review_note,created_at")
      .eq("subject_type", "driver")
      .eq("subject_id", driver.id)
      .order("created_at", { ascending: false }),
    driverRequiredDocuments(driver).then((data) => ({ data })),
  ]);
  const kinds = [
    ...new Map((required ?? []).map((r) => [r.kind, { kind: r.kind, label: r.label, expires: r.expires }])).values(),
  ];
  return (
    <BizPage
      icon={IdCard}
      eyebrow="JMS Logistics & Transport · Driver"
      title={driver.full_name}
      description="Keep your licence and documents current: an expired document takes you off trips automatically."
    >
      <Panel title="Approval" action={<ApprovalChip status={driver.status} />}>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Licence</dt>
            <dd className="font-mono">
              {driver.licence_number} {driver.licence_class ? `(${driver.licence_class})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Licence expires</dt>
            <dd>{driver.licence_expires_on}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Emergency contact</dt>
            <dd>
              {driver.emergency_contact_name} · {driver.emergency_contact_phone}
            </dd>
          </div>
        </dl>
        {driver.review_note ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{driver.review_note}</p>
        ) : null}
      </Panel>
      <Panel title="Documents">
        <ul className="mb-5 divide-y text-sm">
          {kinds.map((k) => {
            const latest = (docs ?? []).find((d) => d.kind === k.kind);
            return (
              <li key={k.kind} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  {k.label}
                  {latest?.expires_on ? (
                    <span className="block text-xs text-muted-foreground">Expires {latest.expires_on}</span>
                  ) : null}
                  {latest?.review_note ? (
                    <span className="block text-xs text-red-700">{latest.review_note}</span>
                  ) : null}
                </span>
                <ApprovalChip status={latest?.status ?? "missing"} label={latest ? undefined : "missing"} />
              </li>
            );
          })}
        </ul>
        <DocumentUpload subjectType="driver" subjectId={driver.id} kinds={kinds} />
      </Panel>
    </BizPage>
  );
}
