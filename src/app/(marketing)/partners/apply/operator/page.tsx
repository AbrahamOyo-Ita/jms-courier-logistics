import { Building2, FileCheck2, Landmark, ShieldCheck, Truck, UserRound } from "lucide-react";

import { ApplyHeader } from "@/components/applications/apply-header";
import { ApplyIntro } from "@/components/applications/apply-intro";
import { ActionForm } from "@/components/transport/action-form";
import { TransportApplicationStatus } from "@/components/transport/application-status";
import type { DocRow } from "@/components/transport/doc-checklist";
import { MODES, MODE_META } from "@/lib/transport/modes";
import { applyAsOperator } from "@/server/actions/transport-ops";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { operatorFor, requiredDocumentsFor } from "@/server/transport/context";
import { pageSeo, withText } from "@/server/content/page-text";

export const generateMetadata = () =>
  pageSeo("partners/apply/operator", {
    title: "Transport operator application",
    eyebrow: "Partners · Apply",
    path: "/partners/apply/operator",
    description:
      "Sell seats on your road, sea or air trips through JMS. Every operator, vehicle and driver is checked against a compliance checklist before going on sale.",
  });

const NEEDS = [
  {
    icon: Building2,
    title: "Company registration",
    body: "Your CAC (or equivalent) registration number and certificate.",
  },
  { icon: FileCheck2, title: "Operating licence", body: "Your transport or carrier licence for each mode you run." },
  {
    icon: ShieldCheck,
    title: "Passenger insurance",
    body: "Provider, policy number and expiry, with the certificate.",
  },
  {
    icon: Truck,
    title: "Fleet details",
    body: "Added after approval: registration and inspection papers per vehicle.",
  },
  { icon: UserRound, title: "A contact person", body: "Who JMS calls about trips, incidents and settlements." },
  { icon: Landmark, title: "Payout account", body: "A company bank account for settlement of your fares." },
];

async function OperatorApplyPage() {
  const session = await getPortalSession();
  const header = (
    <ApplyHeader
      crumbs={[
        { name: "Partners", href: "/partners" },
        { name: "Apply as a transport operator", href: "/partners/apply/operator" },
      ]}
      eyebrow="Transport operator application"
      title="Sell seats on your trips with JMS"
      description="Bus companies, boat operators and airlines: list your scheduled trips, sell seats from the JMS wallet and get settled per statement."
    />
  );
  if (session.kind === "anonymous") {
    return (
      <main id="main" tabIndex={-1} className="outline-none">
        {header}
        <ApplyIntro kind="operator" needs={NEEDS} next="/partners/apply/operator" />
      </main>
    );
  }
  const live = session.kind === "user" && adminConfigured();
  const op = live ? await operatorFor(session.user.id) : null;
  let body: React.ReactNode;
  if (op) {
    const db = adminDb();
    const [{ data: org }, { data: required }, { data: docs }] = await Promise.all([
      db.from("organizations").select("review_note").eq("id", op.orgId).single(),
      requiredDocumentsFor("operator", op.modes, op.countryCode, op.partnerType).then((data) => ({ data })),
      db
        .from("transport_documents")
        .select("id,kind,status,expires_on,review_note,created_at")
        .eq("subject_type", "operator")
        .eq("subject_id", op.orgId),
    ]);
    body = (
      <TransportApplicationStatus
        title={op.name}
        status={op.status}
        reviewNote={org?.review_note ?? null}
        subjectType="operator"
        subjectId={op.orgId}
        required={[...new Map((required ?? []).map((r) => [r.kind, r])).values()]}
        docs={(docs ?? []) as DocRow[]}
        portalHref="/operator"
        canUpload={op.isAdmin}
      />
    );
  } else {
    body = (
      <section className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8" aria-labelledby="form-title">
        <h2 id="form-title" className="text-title font-bold">
          Company details
        </h2>
        <p className="mt-2 mb-6 text-sm text-muted-foreground">
          After this step you&apos;ll upload your registration, licence and insurance documents.
        </p>
        {!live ? (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Preview mode: sign in with a real account to submit.
          </p>
        ) : null}
        <ActionForm
          action={applyAsOperator}
          hidden={{ countryCode: "NG" }}
          submitLabel="Submit and continue"
          tone="gold"
          fields={[
            {
              name: "partnerType",
              label: "You are applying as",
              type: "select",
              required: true,
              defaultValue: "operator",
              options: [
                { value: "operator", label: "Road or sea transport operator" },
                { value: "airline", label: "Airline (scheduled flights)" },
                { value: "travel_partner", label: "Accredited travel partner (flights)" },
              ],
              wide: true,
            },
            { name: "companyName", label: "Registered company name", required: true },
            { name: "registrationNumber", label: "Registration number (CAC)", required: true },
            { name: "address", label: "Head office address", required: true, wide: true },
            {
              name: "modes",
              label: "Modes you operate",
              type: "checks",
              required: true,
              defaultValue: ["road"],
              options: MODES.map((m) => ({ value: m, label: MODE_META[m].label })),
            },
            {
              name: "operatingLicenceNumber",
              label: "Operating licence, air operator certificate or accreditation number",
              required: true,
            },
            { name: "insuranceProvider", label: "Passenger insurance provider", required: true },
            { name: "insurancePolicyNumber", label: "Insurance policy number", required: true },
            { name: "insuranceExpiresOn", label: "Insurance expiry date", type: "date", required: true },
            { name: "contactName", label: "Contact person", required: true },
            { name: "contactPhone", label: "Contact phone", type: "tel", required: true },
            { name: "contactEmail", label: "Contact email", type: "email", required: true },
            { name: "payoutBankName", label: "Bank name", required: true },
            { name: "payoutAccountNumber", label: "Account number (10 digits)", required: true },
            { name: "payoutAccountName", label: "Account name", required: true },
            {
              name: "consent",
              label: "I confirm these details are correct and that I may apply for this company.",
              type: "checkbox",
              required: true,
              wide: true,
            },
          ]}
        />
      </section>
    );
  }
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {header}
      <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-5 md:px-8 md:py-12">{body}</div>
    </main>
  );
}

export default withText("partners/apply/operator", OperatorApplyPage);
