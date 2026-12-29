import type { Metadata } from "next";
import { redirect } from "next/navigation";

import type { BusinessVerificationView } from "@/lib/applications/views";
import { loadBusinessVerification } from "@/server/actions/applications";
import { getPortalSession } from "@/server/auth/session";
import { ApplicationStatusCard } from "@/components/applications/application-status";
import { BusinessVerification } from "@/components/applications/business-verification";

export const metadata: Metadata = { title: "Business verification" };

/**
 * Business (KYB) verification. Until JMS approves the business, the merchant portal is
 * limited to this page, the dashboard and account settings (lib/auth/access).
 */
export default async function BizVerificationPage() {
  const session = await getPortalSession();
  if (session.kind === "anonymous") redirect("/login?next=/biz/verification");
  const live = session.kind === "user";

  let view: BusinessVerificationView | null = live ? await loadBusinessVerification() : null;
  if (!view) {
    if (live) redirect("/biz");
    view = {
      organizationId: "00000000-0000-4000-8000-000000000000",
      status: session.ctx.approvals.merchant ?? "draft",
      name: "Preview business",
      businessType: null,
      registrationNumber: null,
      address: null,
      countryCode: "NG",
      reviewNote: null,
      submittedAt: null,
      reviewedAt: null,
      canSubmit: true,
      documents: [],
    };
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Business verification</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          JMS verifies every business before it can book shipments on account, use the business wallet, bulk upload or
          the API. It protects you, your customers and the network.
        </p>
      </header>
      <ApplicationStatusCard
        app={{
          kind: "merchant",
          status: view.status,
          name: view.name,
          submittedAt: view.submittedAt,
          reviewedAt: view.reviewedAt,
          reviewNote: view.reviewNote,
        }}
      />
      <BusinessVerification view={view} live={live} />
    </div>
  );
}
