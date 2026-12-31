import { redirect } from "next/navigation";
import { Bike, Camera, CreditCard, IdCard, MapPin, Phone } from "lucide-react";

import type { RiderApplicationView } from "@/lib/applications/views";
import { todayIso } from "@/lib/dates/calendar";
import { loadRiderApplication } from "@/server/actions/applications";
import { getPortalSession } from "@/server/auth/session";
import { getNetwork } from "@/server/network/repository";
import { listBanks } from "@/server/payments/paystack-banks";
import { ApplyHeader } from "@/components/applications/apply-header";
import { ApplyIntro } from "@/components/applications/apply-intro";
import { RiderApplication } from "@/components/applications/rider-application";
import { pageSeo, withText } from "@/server/content/page-text";

export const generateMetadata = () =>
  pageSeo("partners/apply/rider", {
    title: "Apply to become a JMS rider",
    eyebrow: "Partners · Apply",
    path: "/partners/apply/rider",
    description:
      "Apply to deliver with JMS: your details, ID, licence, vehicle and payout account. Your progress is saved, and the JMS team reviews every application.",
  });

const NEEDS = [
  { icon: IdCard, title: "Government ID", body: "NIN slip or card, international passport or voter's card." },
  { icon: CreditCard, title: "Driver's licence", body: "Valid for the vehicle you'll use." },
  { icon: Bike, title: "Your vehicle", body: "Motorcycle, tricycle or van, with registration and plate number." },
  { icon: Phone, title: "Your phone", body: "We'll verify it with a one-time code." },
  { icon: MapPin, title: "Service city", body: "The city you'll take jobs in." },
  { icon: Camera, title: "A selfie and a bank account", body: "In your own name, for identity checks and payouts." },
];

async function RiderApplyPage() {
  const session = await getPortalSession();
  const header = (
    <ApplyHeader
      crumbs={[
        { name: "Partners", href: "/partners" },
        { name: "Riders", href: "/partners/riders" },
        { name: "Apply", href: "/partners/apply/rider" },
      ]}
      eyebrow="Rider application"
      title="Ride with JMS"
      description="Deliver parcels in your city on your own schedule. Apply in a few short steps; we save your progress as you go."
    />
  );

  if (session.kind === "anonymous") {
    return (
      <main id="main" tabIndex={-1} className="outline-none">
        {header}
        <ApplyIntro kind="rider" needs={NEEDS} next="/partners/apply/rider" />
      </main>
    );
  }

  const live = session.kind === "user";
  let view: RiderApplicationView | null = live ? await loadRiderApplication() : null;
  if (!view) {
    // Dev preview (no accounts yet): the persona's approval state, nothing from a database.
    const s = session.ctx.approvals.rider ?? null;
    view = {
      status: s,
      currentStep: "personal",
      values: {},
      reviewNote: s === "rejected" ? "Preview: the reviewer's note appears here." : null,
      payout: null,
      phone: { verified: false, number: null },
      fullName: session.user.name ?? "",
      documents: [],
    };
  }
  if (view.status === "submitted" || view.status === "suspended") redirect("/pending-approval");
  if (view.status === "approved") redirect("/rider");

  const [banks, network] = await Promise.all([listBanks(), getNetwork()]);
  const countryName = Object.fromEntries(network.countries.map((c) => [c.code, c.name]));
  const cities = network.cities
    .map((c) => ({ id: c.id, name: c.name, region: c.region, country: countryName[c.countryCode] ?? c.countryCode }))
    .sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name));

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {header}
      <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-5 md:px-8 md:py-12">
        <RiderApplication
          view={view}
          live={live}
          userKey={live ? session.user.id : "preview"}
          banks={banks}
          cities={cities}
          today={todayIso()}
        />
      </div>
    </main>
  );
}

export default withText("partners/apply/rider", RiderApplyPage);
