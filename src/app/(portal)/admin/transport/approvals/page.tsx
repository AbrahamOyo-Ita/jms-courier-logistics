import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { ApprovalChip, Empty } from "@/components/transport/chips";
import { DocViewButton } from "@/components/transport/doc-view-button";
import { PreviewNote } from "@/components/transport/preview-note";
import { MODES } from "@/lib/transport/modes";
import { PARTNER_TYPE_LABEL, PARTNER_TYPES, type PartnerType } from "@/lib/transport/schemas";
import { createOperatorAsStaff, reviewTransportDocument, reviewTransportParty } from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { TRANSPORT_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Operators and drivers" };

type Kind = "operator" | "driver" | "vehicle";
type Doc = {
  id: string;
  subject_id: string;
  kind: string;
  number: string | null;
  status: string;
  expires_on: string | null;
  review_note: string | null;
  created_at: string;
};
const TABS: { id: string; label: string }[] = [
  { id: "review", label: "To review" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected or suspended" },
];

/** A5 rule 9 for transport: nobody carries passengers until JMS approves them and their papers. */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { live, managesMode } = await transportStaffPage(TRANSPORT_PAGE_ROLES);
  const tab = (await searchParams).tab ?? "review";
  const header = {
    icon: BadgeCheck,
    eyebrow: "JMS Logistics & Transport",
    title: "Operators, vehicles and drivers",
    description:
      "Check every document against the original, then approve. Rejections and suspensions need a reason the applicant can act on.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const statuses =
    tab === "approved" ? ["approved"] : tab === "rejected" ? ["rejected", "suspended"] : ["submitted", "draft"];
  const db = adminDb();
  const [{ data: orgs }, { data: drivers }, { data: vehicles }] = await Promise.all([
    db
      .from("organizations")
      .select(
        "id,name,registration_number,address,status,review_note,submitted_at,transport_operators(modes,partner_type,operating_licence_number,insurance_provider,insurance_policy_number,insurance_expires_on,contact)",
      )
      .eq("kind", "transport_operator")
      .in("status", statuses)
      .order("submitted_at")
      .limit(100),
    db
      .from("transport_drivers")
      .select(
        "id,full_name,phone,modes,licence_number,licence_class,licence_expires_on,emergency_contact_name,emergency_contact_phone,status,review_note,organizations(name)",
      )
      .in("status", statuses)
      .order("created_at")
      .limit(100),
    db
      .from("vehicles")
      .select(
        "id,mode,kind,make_model,registration,name,status,review_note,has_gps,organizations(name),seat_layouts(name)",
      )
      .in("status", statuses)
      .order("created_at")
      .limit(100),
  ]);
  const [{ data: routeRows }, { data: terminalRows }] = await Promise.all([
    db
      .from("transport_routes")
      .select("id,is_active,origin_terminal_id,destination_terminal_id,transport_services!inner(mode)"),
    db.from("terminals").select("id,name"),
  ]);
  const terminalName = new Map((terminalRows ?? []).map((t) => [t.id, t.name as string]));
  const routes = (routeRows ?? []).map((r) => ({
    id: r.id as string,
    is_active: r.is_active as boolean,
    mode: (r.transport_services as unknown as { mode: string }).mode,
    name: `${terminalName.get(r.origin_terminal_id) ?? "?"} to ${terminalName.get(r.destination_terminal_id) ?? "?"}`,
  }));
  const routeIds = (routes ?? []).map((r) => r.id);
  const ids = [...[...(orgs ?? []), ...(drivers ?? []), ...(vehicles ?? [])].map((x) => x.id), ...routeIds];
  const { data: docs } = ids.length
    ? await db
        .from("transport_documents")
        .select("id,subject_id,kind,number,status,expires_on,review_note,created_at")
        .in("subject_id", ids)
        .order("created_at", { ascending: false })
    : { data: [] as Doc[] };
  const docsFor = (id: string) => ((docs ?? []) as Doc[]).filter((d) => d.subject_id === id);

  const Decision = ({ kind, id, status, modes }: { kind: Kind; id: string; status: string; modes: string[] }) =>
    modes.some(managesMode) ? (
      <ActionForm
        action={reviewTransportParty}
        hidden={{ kind, id }}
        submitLabel="Record decision"
        fields={[
          {
            name: "status",
            label: "Decision",
            type: "select",
            required: true,
            options: (status === "approved"
              ? ["suspended"]
              : status === "suspended" || status === "rejected"
                ? ["approved", "submitted"]
                : ["approved", "rejected"]
            ).map((v) => ({
              value: v,
              label: v === "submitted" ? "Reopen for review" : v[0]!.toUpperCase() + v.slice(1),
            })),
          },
          { name: "note", label: "Reason (required unless approving)", type: "textarea" },
        ]}
      />
    ) : (
      <p className="text-sm text-muted-foreground">Only the {modes.join("/")} transport manager can decide this.</p>
    );

  const Docs = ({ id, canReview }: { id: string; canReview: boolean }) => {
    const list = docsFor(id);
    if (!list.length) return <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>;
    return (
      <ul className="divide-y text-sm">
        {list.map((d) => (
          <li key={d.id} className="py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-semibold">{d.kind.replaceAll("_", " ")}</span>
                <span className="block text-xs text-muted-foreground">
                  {d.number ? `No. ${d.number} · ` : ""}
                  {d.expires_on ? `expires ${d.expires_on}` : "no expiry"}
                  {d.review_note ? ` · ${d.review_note}` : ""}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <DocViewButton id={d.id} />
                <ApprovalChip status={d.status} />
              </span>
            </div>
            {canReview && d.status === "pending" ? (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-semibold text-blue-700 dark:text-highlight">Review document</summary>
                <div className="mt-2">
                  <ActionForm
                    action={reviewTransportDocument}
                    hidden={{ id: d.id }}
                    submitLabel="Save review"
                    tone="secondary"
                    fields={[
                      {
                        name: "status",
                        label: "Decision",
                        type: "select",
                        required: true,
                        options: [
                          { value: "accepted", label: "Accept" },
                          { value: "rejected", label: "Reject" },
                        ],
                      },
                      {
                        name: "expiresOn",
                        label: "Expiry date (as printed)",
                        type: "date",
                        defaultValue: d.expires_on ?? "",
                      },
                      { name: "note", label: "Note (required to reject)", wide: true },
                    ]}
                  />
                </div>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <BizPage {...header}>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t.id ? "bg-navy-900 text-white" : "border bg-card"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "review" && routeIds.some((id) => docsFor(id).some((d) => d.status === "pending")) ? (
        <>
          <h2 className="text-title font-bold">Route permits</h2>
          {(routes ?? [])
            .filter((r) => docsFor(r.id).some((d) => d.status === "pending"))
            .map((r) => (
              <Panel key={r.id} title={r.name} description={`${r.mode} route · ${r.is_active ? "open" : "closed"}`}>
                <Docs id={r.id} canReview={managesMode(r.mode)} />
              </Panel>
            ))}
        </>
      ) : null}
      <h2 className="text-title font-bold">Operators</h2>
      {orgs?.length ? (
        orgs.map((o) => {
          const p =
            (o.transport_operators as unknown as {
              modes: string[];
              partner_type: PartnerType;
              operating_licence_number: string;
              insurance_provider: string;
              insurance_policy_number: string;
              insurance_expires_on: string;
              contact: { name?: string; phone?: string; email?: string };
            } | null) ?? null;
          const modes = p?.modes ?? [];
          return (
            <Panel
              key={o.id}
              title={o.name}
              description={`${p ? PARTNER_TYPE_LABEL[p.partner_type] : ""} · ${o.registration_number ?? ""} · ${modes.join(", ")} · ${o.address ?? ""}`}
              action={<ApprovalChip status={o.status} />}
            >
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-3 text-sm">
                  <p>
                    Licence <span className="font-mono">{p?.operating_licence_number}</span> · Insurance{" "}
                    {p?.insurance_provider} <span className="font-mono">{p?.insurance_policy_number}</span> to{" "}
                    {p?.insurance_expires_on}
                  </p>
                  <p>
                    Contact: {p?.contact?.name} · {p?.contact?.phone} · {p?.contact?.email}
                  </p>
                  {o.review_note ? <p className="text-muted-foreground">Last note: {o.review_note}</p> : null}
                  <Docs id={o.id} canReview={modes.some(managesMode)} />
                </div>
                <Decision kind="operator" id={o.id} status={o.status} modes={modes} />
              </div>
            </Panel>
          );
        })
      ) : (
        <Panel>
          <Empty title="No operators here" body="Operator applications appear here when submitted." />
        </Panel>
      )}
      {MODES.some(managesMode) && tab === "review" ? (
        <Panel
          title="Add a partner JMS has signed"
          description="For airlines, travel partners, marine operators and JMS's own fleet that don't apply online. It still needs its documents verified and an active agreement before it can sell."
        >
          <ActionForm
            action={createOperatorAsStaff}
            submitLabel="Create partner"
            resetOnSuccess
            fields={[
              { name: "name", label: "Company name", required: true },
              {
                name: "partnerType",
                label: "Partner type",
                type: "select",
                required: true,
                options: PARTNER_TYPES.map((t) => ({ value: t, label: PARTNER_TYPE_LABEL[t] })),
              },
              {
                name: "modes",
                label: "Modes",
                type: "checks",
                options: MODES.filter(managesMode).map((m) => ({ value: m, label: m })),
              },
              { name: "countryCode", label: "Country (ISO code)", defaultValue: "NG" },
              { name: "registrationNumber", label: "Registration number" },
              { name: "address", label: "Address" },
            ]}
          />
        </Panel>
      ) : null}
      <h2 className="text-title font-bold">Vehicles</h2>
      {vehicles?.length ? (
        vehicles.map((v) => (
          <Panel
            key={v.id}
            title={`${v.registration} · ${v.make_model}`}
            description={`${(v.organizations as unknown as { name: string } | null)?.name ?? ""} · ${v.mode} ${v.kind} · ${(v.seat_layouts as unknown as { name: string } | null)?.name ?? ""}${v.has_gps ? " · GPS" : ""}`}
            action={<ApprovalChip status={v.status} />}
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <Docs id={v.id} canReview={managesMode(v.mode)} />
              <Decision kind="vehicle" id={v.id} status={v.status} modes={[v.mode]} />
            </div>
          </Panel>
        ))
      ) : (
        <Panel>
          <Empty title="No vehicles here" body="Operators add vehicles after they are approved." />
        </Panel>
      )}
      <h2 className="text-title font-bold">Drivers</h2>
      {drivers?.length ? (
        drivers.map((d) => (
          <Panel
            key={d.id}
            title={d.full_name}
            description={`${d.phone} · ${(d.organizations as unknown as { name: string } | null)?.name ?? "Independent"} · ${(d.modes as string[]).join(", ")}`}
            action={<ApprovalChip status={d.status} />}
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                <p>
                  Licence <span className="font-mono">{d.licence_number}</span>{" "}
                  {d.licence_class ? `(class ${d.licence_class})` : ""}, expires {d.licence_expires_on}
                </p>
                <p>
                  Emergency contact: {d.emergency_contact_name} · {d.emergency_contact_phone}
                </p>
                <Docs id={d.id} canReview={(d.modes as string[]).some(managesMode)} />
              </div>
              <Decision kind="driver" id={d.id} status={d.status} modes={d.modes as string[]} />
            </div>
          </Panel>
        ))
      ) : (
        <Panel>
          <Empty title="No drivers here" body="Driver applications appear here when submitted." />
        </Panel>
      )}
    </BizPage>
  );
}
