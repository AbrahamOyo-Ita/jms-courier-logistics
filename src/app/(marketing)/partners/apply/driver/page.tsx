import { CalendarClock, IdCard, Phone, ShieldCheck, Smartphone, UserRound } from "lucide-react";

import { ApplyHeader } from "@/components/applications/apply-header";
import { ApplyIntro } from "@/components/applications/apply-intro";
import { ActionForm } from "@/components/transport/action-form";
import { TransportApplicationStatus } from "@/components/transport/application-status";
import type { DocRow } from "@/components/transport/doc-checklist";
import { MODES, MODE_META } from "@/lib/transport/modes";
import { applyAsDriver } from "@/server/actions/transport-ops";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { driverFor, driverRequiredDocuments } from "@/server/transport/context";
import { pageSeo, withText } from "@/server/content/page-text";

export const generateMetadata = () =>
  pageSeo("partners/apply/driver", {
    title: "Driver application",
    eyebrow: "Partners · Apply",
    path: "/partners/apply/driver",
    description:
      "Apply to drive passengers with a JMS transport operator. JMS checks every licence and ID before a driver is given a trip.",
  });

const NEEDS = [
  { icon: IdCard, title: "Driver's licence", body: "Valid for the vehicle class you drive, with its expiry date." },
  { icon: UserRound, title: "Government ID", body: "NIN slip or card, international passport or voter's card." },
  { icon: Phone, title: "Emergency contact", body: "Someone JMS can reach if anything happens on a trip." },
  { icon: Smartphone, title: "A smartphone", body: "For your trip list, boarding scans and live location." },
  {
    icon: CalendarClock,
    title: "Your operator",
    body: "The transport company you drive for, if it is already on JMS.",
  },
  { icon: ShieldCheck, title: "A clean record", body: "Safety incidents are investigated and can lead to suspension." },
];

async function DriverApplyPage() {
  const session = await getPortalSession();
  const header = (
    <ApplyHeader
      crumbs={[
        { name: "Partners", href: "/partners" },
        { name: "Apply as a driver", href: "/partners/apply/driver" },
      ]}
      eyebrow="Driver application"
      title="Drive passengers with JMS"
      description="Drive scheduled road trips for a JMS-approved operator. Your trips, manifests and boarding scans all live in the JMS driver app."
    />
  );
  if (session.kind === "anonymous") {
    return (
      <main id="main" tabIndex={-1} className="outline-none">
        {header}
        <ApplyIntro kind="driver" needs={NEEDS} next="/partners/apply/driver" />
      </main>
    );
  }
  const live = session.kind === "user" && adminConfigured();
  const driver = live ? await driverFor(session.user.id) : null;
  let body: React.ReactNode;
  if (driver) {
    const db = adminDb();
    const [{ data: required }, { data: docs }] = await Promise.all([
      driverRequiredDocuments(driver).then((data) => ({ data })),
      db
        .from("transport_documents")
        .select("id,kind,status,expires_on,review_note,created_at")
        .eq("subject_type", "driver")
        .eq("subject_id", driver.id),
    ]);
    body = (
      <TransportApplicationStatus
        title={driver.full_name}
        status={driver.status}
        reviewNote={driver.review_note}
        subjectType="driver"
        subjectId={driver.id}
        required={[...new Map((required ?? []).map((r) => [r.kind, r])).values()]}
        docs={(docs ?? []) as DocRow[]}
        portalHref="/driver"
        canUpload
      />
    );
  } else {
    const { data: operators } = live
      ? await adminDb()
          .from("organizations")
          .select("id,name")
          .eq("kind", "transport_operator")
          .eq("status", "approved")
          .order("name")
      : { data: [] as { id: string; name: string }[] };
    body = (
      <section className="rounded-3xl border bg-card p-6 shadow-soft sm:p-8" aria-labelledby="form-title">
        <h2 id="form-title" className="text-title font-bold">
          Your details
        </h2>
        <p className="mt-2 mb-6 text-sm text-muted-foreground">
          After this step you&apos;ll upload photos of your licence and ID.
        </p>
        {!live ? (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Preview mode: sign in with a real account to submit.
          </p>
        ) : null}
        <ActionForm
          action={applyAsDriver}
          submitLabel="Submit and continue"
          tone="gold"
          fields={[
            {
              name: "fullName",
              label: "Full name (as on your licence)",
              required: true,
              defaultValue: session.user.name ?? "",
            },
            { name: "phone", label: "Phone number", type: "tel", required: true, placeholder: "+234…" },
            {
              name: "operatorId",
              label: "Operator you drive for",
              type: "select",
              options: (operators ?? []).map((o) => ({ value: o.id, label: o.name })),
              hint: "Leave blank if your company isn't on JMS yet.",
            },
            {
              name: "modes",
              label: "What you drive",
              type: "checks",
              required: true,
              defaultValue: ["road"],
              options: MODES.map((m) => ({
                value: m,
                label: `${MODE_META[m].label} (${MODE_META[m].vehicle.toLowerCase()})`,
              })),
            },
            { name: "licenceNumber", label: "Licence number", required: true },
            { name: "licenceClass", label: "Licence class (optional)" },
            { name: "licenceExpiresOn", label: "Licence expiry date", type: "date", required: true },
            { name: "emergencyName", label: "Emergency contact name", required: true },
            { name: "emergencyPhone", label: "Emergency contact phone", type: "tel", required: true },
            {
              name: "consent",
              label: "I confirm these details are correct and agree that JMS may verify them.",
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

export default withText("partners/apply/driver", DriverApplyPage);
