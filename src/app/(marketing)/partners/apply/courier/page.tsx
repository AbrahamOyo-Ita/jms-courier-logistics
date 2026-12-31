import { redirect } from "next/navigation";
import { Building2, CreditCard, FileBadge, MapPinned, Truck, UserRound } from "lucide-react";

import type { CourierApplicationView } from "@/lib/applications/views";
import { loadCourierApplication } from "@/server/actions/applications";
import { getPortalSession } from "@/server/auth/session";
import { getNetwork } from "@/server/network/repository";
import { listBanks } from "@/server/payments/paystack-banks";
import { ApplyHeader } from "@/components/applications/apply-header";
import { ApplyIntro } from "@/components/applications/apply-intro";
import { CourierApplication } from "@/components/applications/courier-application";
import { pageSeo, withText } from "@/server/content/page-text";

export const generateMetadata = () =>
  pageSeo("partners/apply/courier", {
    title: "Apply as a courier or freight company",
    eyebrow: "Partners · Apply",
    path: "/partners/apply/courier",
    description:
      "Apply to partner with JMS as a courier or freight company: company details, licence, coverage, fleet and payout account. The JMS team reviews every application.",
  });

const NEEDS = [
  {
    icon: Building2,
    title: "Company registration",
    body: "Registered name, CAC RC/BN number or your country's equivalent.",
  },
  {
    icon: FileBadge,
    title: "Operating licence",
    body: "Your courier or freight licence. Insurance certificate if you have one.",
  },
  { icon: MapPinned, title: "Coverage", body: "The cities you serve and the road, air or sea lanes you run." },
  { icon: Truck, title: "Fleet summary", body: "Roughly how many motorcycles, vans and trucks you operate." },
  { icon: UserRound, title: "A contact person", body: "Who the JMS partner team should talk to day to day." },
  { icon: CreditCard, title: "Company bank account", body: "In the company's registered name, for settlements." },
];

async function CourierApplyPage() {
  const session = await getPortalSession();
  const header = (
    <ApplyHeader
      crumbs={[
        { name: "Partners", href: "/partners" },
        { name: "Couriers", href: "/partners/couriers" },
        { name: "Apply", href: "/partners/apply/courier" },
      ]}
      eyebrow="Courier and freight partners"
      title="Partner with JMS"
      description="Courier and freight companies that move goods by road, air or sea can join the JMS network. Apply in a few short steps; we save your progress as you go."
    />
  );

  if (session.kind === "anonymous") {
    return (
      <main id="main" tabIndex={-1} className="outline-none">
        {header}
        <ApplyIntro kind="courier" needs={NEEDS} next="/partners/apply/courier" />
      </main>
    );
  }

  const live = session.kind === "user";
  let view: CourierApplicationView | null = live ? await loadCourierApplication() : null;
  if (!view) {
    // Dev preview (no accounts yet): the persona's approval state, nothing from a database.
    const s = session.ctx.approvals.partner ?? null;
    view = {
      organizationId: null,
      status: s,
      currentStep: "company",
      values: {},
      reviewNote: s === "rejected" ? "Preview: the reviewer's note appears here." : null,
      payout: null,
      documents: [],
    };
  }
  if (view.status === "submitted" || view.status === "suspended") redirect("/pending-approval");
  if (view.status === "approved") redirect("/partner");

  const [banks, network] = await Promise.all([listBanks(), getNetwork()]);
  const countryName = Object.fromEntries(network.countries.map((c) => [c.code, c.name]));
  const cities = network.cities
    .map((c) => ({ id: c.id, name: c.name, region: c.region, country: countryName[c.countryCode] ?? c.countryCode }))
    .sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name));

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {header}
      <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-5 md:px-8 md:py-12">
        <CourierApplication
          view={view}
          live={live}
          userKey={live ? session.user.id : "preview"}
          banks={banks}
          cities={cities}
        />
      </div>
    </main>
  );
}

export default withText("partners/apply/courier", CourierApplyPage);
