import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bike, FileText, Landmark, ShieldCheck, UserRound } from "lucide-react";
import { z } from "zod";

import { REVIEWER_ROLES, reviewerMayAct } from "@/lib/approvals/transitions";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { Badge } from "@/components/ui/badge";
import { DetailRow, SectionCard } from "@/components/security/section-card";
import { LocalTime } from "@/components/security/local-time";
import { DocumentGrid, PayoutDetails, ReviewHistory } from "@/components/admin/approval-blocks";
import { capitalise, cityName, humanise, loadRider, reviewerScopes } from "@/components/admin/approval-data";
import { DetailHeader, LoadFailed, PreviewDetail } from "@/components/admin/detail-shell";

export const metadata: Metadata = { title: "Rider application" };

export default async function RiderApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaffPage(REVIEWER_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  if (!adminConfigured() || session.kind !== "user") return <PreviewDetail kind="rider" />;

  let data;
  try {
    data = await loadRider(id);
  } catch (e) {
    console.error(JSON.stringify({ level: "error", msg: "rider_detail_failed", error: String(e) }));
    return <LoadFailed kind="rider" />;
  }
  if (!data) notFound();
  if (!reviewerMayAct(await reviewerScopes(session.user.id), data.country)) notFound();
  const { app, contact, documents, reviewer } = data;
  const personal = app.personal ?? {};
  const str = (k: string) => (typeof personal[k] === "string" && personal[k] ? (personal[k] as string) : null);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <DetailHeader
        kind="rider"
        id={app.id}
        status={app.status}
        title={contact.fullName ?? "Unnamed applicant"}
        subtitle={[app.vehicle_type ? capitalise(app.vehicle_type) : null, cityName(app.service_city_id)]
          .filter(Boolean)
          .join(" · ")}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard icon={<UserRound />} title="Applicant">
          <dl>
            <DetailRow label="Full name">{contact.fullName ?? "Not given"}</DetailRow>
            <DetailRow label="Email">{contact.email ?? "None"}</DetailRow>
            <DetailRow label="Phone">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{contact.phone ?? "None"}</span>
                {contact.phoneVerified ? (
                  <Badge variant="success">Verified</Badge>
                ) : (
                  <Badge variant="warning">Not verified</Badge>
                )}
              </span>
            </DetailRow>
            <DetailRow label="Date of birth">{str("date_of_birth") ?? "Not given"}</DetailRow>
            <DetailRow label="Home address">{str("home_address") ?? "Not given"}</DetailRow>
            <DetailRow label="Emergency contact">
              {[str("emergency_contact_name"), str("emergency_contact_phone")].filter(Boolean).join(" · ") ||
                "Not given"}
            </DetailRow>
          </dl>
        </SectionCard>
        <SectionCard icon={<Bike />} title="Vehicle and area">
          <dl>
            <DetailRow label="Vehicle type">{app.vehicle_type ? capitalise(app.vehicle_type) : "Not given"}</DetailRow>
            <DetailRow label="Plate number">
              <span className="font-mono">{app.plate_number ?? "Not given"}</span>
            </DetailRow>
            <DetailRow label="Vehicle registration">
              <span className="font-mono">{app.vehicle_registration ?? "Not given"}</span>
            </DetailRow>
            <DetailRow label="Service city">{cityName(app.service_city_id) ?? "Not given"}</DetailRow>
            <DetailRow label="Consent">{app.consent_at ? <LocalTime iso={app.consent_at} /> : "Not given"}</DetailRow>
            <DetailRow label="Current step">{humanise(app.current_step)}</DetailRow>
          </dl>
        </SectionCard>
        <SectionCard icon={<Landmark />} title="Payout account" description="Verified with the bank before submission.">
          <PayoutDetails payout={app} compareWith={contact.fullName} />
        </SectionCard>
        <SectionCard icon={<ShieldCheck />} title="Review">
          <ReviewHistory review={app} reviewer={reviewer} />
        </SectionCard>
      </div>
      <SectionCard
        icon={<FileText />}
        title="Documents"
        description="ID card, driver's licence, vehicle registration and selfie."
      >
        <DocumentGrid documents={documents} />
      </SectionCard>
    </div>
  );
}
