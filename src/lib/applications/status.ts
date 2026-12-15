import type { ApprovalStatus } from "@/lib/auth/access";

/**
 * How an application's review is shown on /pending-approval and /biz/verification:
 * Submitted → Under review → Decision.
 */

export type ApplicationKind = "rider" | "partner" | "merchant";

export type StageState = "done" | "current" | "upcoming" | "failed";
export type Stage = { id: "submitted" | "review" | "decision"; label: string; state: StageState; detail?: string };

/** [PLACEHOLDER: review time] until JMS confirms its review SLA. */
export const REVIEW_TIME_PLACEHOLDER = "[PLACEHOLDER: review time]";

export function reviewStages(status: ApprovalStatus): Stage[] {
  const submitted: Stage = { id: "submitted", label: "Submitted", state: "done" };
  const review: Stage = { id: "review", label: "Under review", state: "done" };
  const decision: Stage = { id: "decision", label: "Decision", state: "upcoming" };
  switch (status) {
    case "draft":
      return [
        { ...submitted, state: "current", label: "Not submitted yet" },
        { ...review, state: "upcoming" },
        decision,
      ];
    case "submitted":
      return [submitted, { ...review, state: "current" }, decision];
    case "approved":
      return [submitted, review, { ...decision, label: "Approved", state: "done" }];
    case "rejected":
      return [submitted, review, { ...decision, label: "Changes needed", state: "failed" }];
    case "suspended":
      return [submitted, review, { ...decision, label: "Suspended", state: "failed" }];
  }
}

export const KIND_LABEL: Record<ApplicationKind, string> = {
  rider: "Rider application",
  partner: "Courier company application",
  merchant: "Business verification",
};

export const STATUS_LABEL: Record<ApprovalStatus, string> = {
  draft: "In progress",
  submitted: "Under review",
  approved: "Approved",
  rejected: "Changes needed",
  suspended: "Suspended",
};

export function statusTone(status: ApprovalStatus): "info" | "warning" | "success" | "danger" {
  switch (status) {
    case "approved":
      return "success";
    case "rejected":
    case "suspended":
      return "danger";
    case "submitted":
      return "warning";
    default:
      return "info";
  }
}

/** Where the applicant continues for each kind and status. */
export function applicationAction(
  kind: ApplicationKind,
  status: ApprovalStatus,
): { href: string; label: string } | null {
  const editHref =
    kind === "rider" ? "/partners/apply/rider" : kind === "partner" ? "/partners/apply/courier" : "/biz/verification";
  switch (status) {
    case "draft":
      return { href: editHref, label: "Continue your application" };
    case "rejected":
      return { href: editHref, label: "Update and resubmit" };
    case "approved":
      return kind === "rider"
        ? { href: "/rider", label: "Open the rider app" }
        : kind === "partner"
          ? { href: "/partner", label: "Open the partner portal" }
          : { href: "/biz", label: "Open your business dashboard" };
    case "submitted":
      return kind === "merchant" ? { href: "/biz/verification", label: "See your documents" } : null;
    case "suspended":
      return null;
  }
}

/** Short summary of what the applicant should expect next. */
export function nextStepCopy(kind: ApplicationKind, status: ApprovalStatus): string {
  const who = kind === "rider" ? "you" : "your company";
  switch (status) {
    case "draft":
      return "Your application isn't submitted yet. Finish the remaining steps and submit it for review.";
    case "submitted":
      return `A member of the JMS team is checking your details and documents. We'll email and text ${kind === "rider" ? "you" : "the account owner"} as soon as there's a decision. You don't need to do anything now.`;
    case "approved":
      return kind === "merchant"
        ? "Your business is verified. Shipments, the business wallet, bulk upload and API access are all open."
        : `You're approved. ${kind === "rider" ? "Open the rider app to go online and take jobs." : "Open the partner portal to manage jobs and your team."}`;
    case "rejected":
      return "We couldn't approve this yet. Read the note from the reviewer, update what's needed and resubmit.";
    case "suspended":
      return `Access for ${who} is paused. You can't take jobs or receive payouts while suspended. Contact the JMS partner team to resolve it.`;
  }
}
