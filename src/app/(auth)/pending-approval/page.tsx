import { getContact } from "@/server/content/settings";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Hourglass } from "lucide-react";

import type { ApplicationSummary } from "@/lib/applications/views";
import { loadMyApplications } from "@/server/actions/applications";
import { getPortalSession } from "@/server/auth/session";
import { ApplicationStatusCard } from "@/components/applications/application-status";
import { AuthCard } from "@/components/auth/auth-card";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Application status",
  description: "Where your JMS partner or business application is in review.",
};

/**
 * Partners (riders, courier companies) and businesses wait here while JMS staff review
 * them (A5 rule 9). Each application shows its stage, the reviewer's note and what to do
 * next; nobody can work until approved.
 */
export default async function PendingApprovalPage() {
  const session = await getPortalSession();
  if (session.kind === "anonymous") redirect("/login?next=/pending-approval");

  let apps: ApplicationSummary[] = [];
  if (session.kind === "user") {
    apps = (await loadMyApplications()) ?? [];
  } else {
    // Dev preview: build the cards from the persona's approval claims.
    const a = session.ctx.approvals;
    if (a.rider)
      apps.push({ kind: "rider", status: a.rider, name: null, submittedAt: null, reviewedAt: null, reviewNote: null });
    if (a.partner)
      apps.push({
        kind: "partner",
        status: a.partner,
        name: "Preview company",
        submittedAt: null,
        reviewedAt: null,
        reviewNote: null,
      });
    if (a.merchant)
      apps.push({
        kind: "merchant",
        status: a.merchant,
        name: "Preview business",
        submittedAt: null,
        reviewedAt: null,
        reviewNote: null,
      });
  }
  const { phone } = await getContact();
  // Transport drivers and operators manage their documents on their own application pages.
  const transport = (
    [
      ["driver", "Driver application", "/partners/apply/driver"],
      ["operator", "Transport operator application", "/partners/apply/operator"],
    ] as const
  ).filter(([k]) => session.ctx.approvals[k] && session.ctx.approvals[k] !== "approved");

  return (
    <AuthCard
      wide
      icon={<Hourglass />}
      eyebrow="Application status"
      title={apps.some((a) => a.status === "submitted") ? "We're reviewing your application" : "Your applications"}
      description="The JMS partner team checks every application by hand before anyone can take work. We'll email and text you when there's a decision."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Questions?{" "}
            <Link href="/contact" className="font-medium text-blue-700 transition-colors hover:text-slate-900">
              Contact JMS
            </Link>{" "}
            or call{" "}
            <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-medium text-blue-700">
              {phone}
            </a>
            .
          </p>
          <SignOutButton size="sm" />
        </div>
      }
    >
      {transport.length ? (
        <div className="mb-4 flex flex-col gap-3">
          {transport.map(([k, label, href]) => (
            <div
              key={k}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border bg-card p-5"
            >
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="text-sm text-muted-foreground">
                  Status: {String(session.ctx.approvals[k]).replaceAll("_", " ")}
                </span>
              </span>
              <Button asChild size="sm" arrow>
                <Link href={href}>Documents and status</Link>
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {apps.length || transport.length ? (
        <div className="flex flex-col gap-4">
          {apps.map((a) => (
            <ApplicationStatusCard key={`${a.kind}-${a.name ?? ""}`} app={a} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-start gap-4 rounded-[24px] border bg-card p-6">
          <p className="text-sm text-muted-foreground">You haven&apos;t started a partner application yet.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild arrow>
              <Link href="/partners/apply/rider">Apply as a rider</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/partners/apply/courier">Apply as a courier company</Link>
            </Button>
          </div>
        </div>
      )}
    </AuthCard>
  );
}
