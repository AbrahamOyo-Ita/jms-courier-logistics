import type { Metadata } from "next";
import { Building2 } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ApprovalChip, Chip } from "@/components/transport/chips";
import { DocChecklist, type DocRow } from "@/components/transport/doc-checklist";
import { DocumentUpload } from "@/components/transport/document-upload";
import { NoOperator } from "@/components/transport/no-operator";
import { describePolicy, type PolicyTier } from "@/lib/transport/fares";
import { PARTNER_TYPE_LABEL } from "@/lib/transport/schemas";
import { adminDb } from "@/server/db";
import { currentOperator, requiredDocumentsFor } from "@/server/transport/context";

export const metadata: Metadata = { title: "Company and documents" };

export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const [{ data: org }, { data: profile }, { data: docs }, { data: required }, { data: agreements }] =
    await Promise.all([
      db
        .from("organizations")
        .select("name,registration_number,address,status,review_note")
        .eq("id", op.orgId)
        .single(),
      db.from("transport_operators").select("*").eq("organization_id", op.orgId).single(),
      db
        .from("transport_documents")
        .select("id,kind,status,expires_on,review_note,created_at")
        .eq("subject_type", "operator")
        .eq("subject_id", op.orgId),
      requiredDocumentsFor("operator", op.modes, op.countryCode, op.partnerType).then((data) => ({ data })),
      db
        .from("operator_agreements")
        .select("id,mode,commission_bps,status,effective_from,ends_on,transport_cancellation_policies(name,tiers)")
        .eq("operator_id", op.orgId)
        .neq("status", "draft")
        .order("effective_from", { ascending: false }),
    ]);
  const req = [...new Map((required ?? []).map((r) => [r.kind, r])).values()];
  return (
    <BizPage
      icon={Building2}
      eyebrow={op.name}
      title="Company and documents"
      description="Your licences and insurance must stay current. JMS warns you 30, 14 and 3 days before anything expires."
    >
      <Panel title={org?.name ?? op.name} action={<ApprovalChip status={org?.status ?? "submitted"} />}>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Registration</dt>
            <dd className="font-mono">{org?.registration_number}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Operating licence</dt>
            <dd className="font-mono">{profile?.operating_licence_number}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Insurance</dt>
            <dd>
              {profile?.insurance_provider} · {profile?.insurance_policy_number} (to {profile?.insurance_expires_on})
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Partnership</dt>
            <dd>
              {PARTNER_TYPE_LABEL[op.partnerType]} · {op.modes.join(", ")} · {op.countryCode}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Payout account</dt>
            <dd>
              {profile?.payout_bank_name} ••{String(profile?.payout_account_number ?? "").slice(-4)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Address</dt>
            <dd>{org?.address}</dd>
          </div>
        </dl>
      </Panel>
      <Panel
        title="Agreements with JMS"
        description="Your commission and cancellation policy come from your signed agreement. Trips can't be sold without an active one."
      >
        {agreements?.length ? (
          <ul className="divide-y text-sm">
            {agreements.map((a) => {
              const policy = a.transport_cancellation_policies as unknown as {
                name: string;
                tiers: PolicyTier[];
              } | null;
              return (
                <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-semibold capitalize">{a.mode}</span> · JMS commission{" "}
                    <span className="font-mono">{a.commission_bps / 100}%</span> · from {a.effective_from}
                    {a.ends_on ? ` to ${a.ends_on}` : ""}
                    <span className="block text-xs text-muted-foreground">
                      {policy
                        ? `${policy.name}: ${describePolicy(policy.tiers).join(" · ")}`
                        : "Cancellation policy: the JMS default for this mode"}
                    </span>
                  </span>
                  <Chip tone={a.status === "active" ? "success" : "neutral"}>{a.status}</Chip>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No agreement yet. JMS will send your partnership agreement once your documents are verified.
          </p>
        )}
      </Panel>
      <Panel title="Company documents">
        <DocChecklist required={req} docs={(docs ?? []) as DocRow[]} />
        {op.isAdmin ? (
          <div className="mt-4 border-t pt-4">
            <DocumentUpload
              subjectType="operator"
              subjectId={op.orgId}
              kinds={req.map((r) => ({ kind: r.kind, label: r.label, expires: r.expires }))}
            />
          </div>
        ) : null}
      </Panel>
    </BizPage>
  );
}
