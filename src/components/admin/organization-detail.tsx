import { notFound } from "next/navigation";
import { Building2, FileText, Landmark, Route, ShieldCheck, Truck, Users } from "lucide-react";
import { z } from "zod";

import { REVIEWER_ROLES, reviewerMayAct } from "@/lib/approvals/transitions";
import { BUSINESS_TYPE_LABELS } from "@/lib/auth/schemas";
import { COUNTRIES } from "@/lib/network/seed";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { Badge } from "@/components/ui/badge";
import { DetailRow, SectionCard } from "@/components/security/section-card";
import { LocalTime } from "@/components/security/local-time";
import { DocumentGrid, PayoutDetails, ReviewHistory } from "@/components/admin/approval-blocks";
import { cityName, humanise, loadOrganization, reviewerScopes } from "@/components/admin/approval-data";
import { DetailHeader, LoadFailed, PreviewDetail } from "@/components/admin/detail-shell";

const businessType = (t: string | null) =>
  t ? (BUSINESS_TYPE_LABELS[t as keyof typeof BUSINESS_TYPE_LABELS] ?? humanise(t)) : "Not given";
const countryName = (c: string) => COUNTRIES.find((x) => x.code === c)?.name ?? c;
const text = (v: unknown) => (typeof v === "string" && v ? v : typeof v === "number" ? String(v) : null);

/** Detail page for a courier company (kind "company") or a business (kind "business"). */
export async function OrganizationDetail({
  kind,
  params,
}: {
  kind: "company" | "business";
  params: Promise<{ id: string }>;
}) {
  const session = await requireStaffPage(REVIEWER_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  if (!adminConfigured() || session.kind !== "user") return <PreviewDetail kind={kind} />;

  let data;
  try {
    data = await loadOrganization(id, kind);
  } catch (e) {
    console.error(JSON.stringify({ level: "error", msg: "organization_detail_failed", error: String(e) }));
    return <LoadFailed kind={kind} />;
  }
  if (!data) notFound();
  const { org, application, people, documents, reviewer } = data;
  if (!reviewerMayAct(await reviewerScopes(session.user.id), org.country_code)) notFound();
  const owner = people.find((p) => p.role === "partner_admin" || p.role === "merchant_owner") ?? people[0];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <DetailHeader
        kind={kind}
        id={org.id}
        status={org.status}
        title={org.name}
        subtitle={[businessType(org.business_type), countryName(org.country_code)].join(" · ")}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard icon={<Building2 />} title={kind === "company" ? "Company" : "Business"}>
          <dl>
            <DetailRow label="Registered name">{org.name}</DetailRow>
            <DetailRow label="Type">{businessType(org.business_type)}</DetailRow>
            <DetailRow label="Registration number">
              <span className="font-mono">{org.registration_number ?? "Not given"}</span>
            </DetailRow>
            <DetailRow label="Country">{countryName(org.country_code)}</DetailRow>
            <DetailRow label="Address">{org.address ?? "Not given"}</DetailRow>
            {application ? (
              <>
                <DetailRow label="Operating licence no.">
                  <span className="font-mono">{text(application.company.operating_licence_number) ?? "Not given"}</span>
                </DetailRow>
                <DetailRow label="Year established">
                  {text(application.company.year_established) ?? "Not given"}
                </DetailRow>
                <DetailRow label="Website">{text(application.company.website) ?? "None"}</DetailRow>
              </>
            ) : null}
            <DetailRow label="Created">
              <LocalTime iso={org.created_at} />
            </DetailRow>
          </dl>
        </SectionCard>
        <SectionCard icon={<Users />} title="People" description="Account owner and team members.">
          {people.length === 0 ? (
            <p className="text-sm text-muted-foreground">No members found.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {people.map((p) => (
                <li key={p.user_id} className="flex flex-col gap-0.5 py-3">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {p.fullName ?? "Unnamed"} <Badge variant="outline">{humanise(p.role)}</Badge>
                  </p>
                  <p className="text-sm break-all text-muted-foreground">
                    {[p.email, p.phone].filter(Boolean).join(" · ") || "No contact details"}
                    {p.phone ? (p.phoneVerified ? " (phone verified)" : " (phone not verified)") : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {application ? (
            <dl className="rounded-2xl bg-muted/50 px-4">
              <DetailRow label="Contact person">
                {[text(application.contact.name), text(application.contact.role)].filter(Boolean).join(", ") ||
                  "Not given"}
              </DetailRow>
              <DetailRow label="Contact details">
                {[text(application.contact.email), text(application.contact.phone)].filter(Boolean).join(" · ") ||
                  "Not given"}
              </DetailRow>
            </dl>
          ) : null}
        </SectionCard>
        {application ? (
          <>
            <SectionCard icon={<Route />} title="Service areas and routes">
              <div className="flex flex-wrap gap-1.5">
                {application.service_areas.length ? (
                  application.service_areas.map((a) => (
                    <Badge key={a} variant="info">
                      {cityName(a)}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No service areas given.</p>
                )}
              </div>
              {application.routes.length ? (
                <ul className="flex flex-col divide-y rounded-2xl border">
                  {application.routes.map((r, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                      <span className="font-medium">
                        {cityName(r.origin_city) ?? "?"} → {cityName(r.destination_city) ?? "?"}
                      </span>
                      <span className="text-muted-foreground">
                        {(r.modes ?? []).map(humanise).join(", ") || "Modes not given"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </SectionCard>
            <SectionCard icon={<Truck />} title="Fleet">
              <dl>
                {(["motorcycles", "vans", "trucks", "other"] as const).map((k) => (
                  <DetailRow key={k} label={humanise(k)}>
                    {text(application.fleet[k]) ?? "0"}
                  </DetailRow>
                ))}
                {text(application.fleet.notes) ? (
                  <DetailRow label="Notes">{text(application.fleet.notes)}</DetailRow>
                ) : null}
              </dl>
            </SectionCard>
            <SectionCard
              icon={<Landmark />}
              title="Payout account"
              description="Verified with the bank before submission."
            >
              <PayoutDetails payout={application} compareWith={org.name} />
            </SectionCard>
          </>
        ) : null}
        <SectionCard icon={<ShieldCheck />} title="Review">
          <ReviewHistory review={org} reviewer={reviewer} />
          {kind === "business" && owner ? (
            <p className="text-xs text-muted-foreground">Owner: {owner.fullName ?? owner.email ?? "Unknown"}</p>
          ) : null}
        </SectionCard>
      </div>
      <SectionCard
        icon={<FileText />}
        title="Documents"
        description={
          kind === "company"
            ? "Operating licence and any insurance certificate."
            : "CAC certificate (or equivalent), director's ID and proof of address."
        }
      >
        <DocumentGrid documents={documents} />
      </SectionCard>
    </div>
  );
}
