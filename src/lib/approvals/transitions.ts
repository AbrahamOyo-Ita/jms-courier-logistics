import { z } from "zod";

import type { ApprovalStatus } from "@/lib/auth/access";

/**
 * Partner, rider and business approvals (A5 rule 9). Staff can only move an
 * application along these edges:
 *   submitted → approved | rejected
 *   approved  → suspended
 *   suspended → approved (reinstate)
 *   rejected  → (the applicant edits and resubmits; staff do nothing)
 *   draft     → (the applicant hasn't submitted yet)
 */
export const REVIEW_ACTIONS = ["approve", "reject", "suspend"] as const;
export type ReviewAction = (typeof REVIEW_ACTIONS)[number];

export const APPLICATION_KINDS = ["rider", "company", "business"] as const;
export type ApplicationKind = (typeof APPLICATION_KINDS)[number];

const EDGES: Record<ApprovalStatus, Partial<Record<ReviewAction, ApprovalStatus>>> = {
  draft: {},
  submitted: { approve: "approved", reject: "rejected" },
  approved: { suspend: "suspended" },
  suspended: { approve: "approved" },
  rejected: {},
};

export function allowedActions(status: ApprovalStatus): ReviewAction[] {
  return REVIEW_ACTIONS.filter((a) => EDGES[status][a]);
}

export function nextStatus(status: ApprovalStatus, action: ReviewAction): ApprovalStatus | null {
  return EDGES[status][action] ?? null;
}

export const ACTION_LABELS: Record<ApprovalStatus, Partial<Record<ReviewAction, string>>> = {
  draft: {},
  submitted: { approve: "Approve", reject: "Reject" },
  approved: { suspend: "Suspend" },
  suspended: { approve: "Reinstate" },
  rejected: {},
};

/** A note is required to reject or suspend, so the applicant (and the audit log) knows why. */
export function noteRequired(action: ReviewAction): boolean {
  return action === "reject" || action === "suspend";
}

export const reviewSchema = z
  .object({
    kind: z.enum(APPLICATION_KINDS),
    id: z.uuid(),
    action: z.enum(REVIEW_ACTIONS),
    note: z
      .string()
      .trim()
      .max(2000, "Keep the note under 2,000 characters")
      .optional()
      .transform((v) => v || null),
  })
  .superRefine((v, ctx) => {
    if (noteRequired(v.action) && !v.note) {
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message: v.action === "reject" ? "Say why it was rejected" : "Say why it is suspended",
      });
    }
  });
export type ReviewInput = z.input<typeof reviewSchema>;

/** Staff role rows with scope, as stored in `user_roles`. */
export type RoleScope = { role: string; country_code: string | null };

export const REVIEWER_ROLES = ["super_admin", "country_admin", "partner_manager"] as const;

/**
 * May this reviewer act on an application from `country`? Super admins and partner
 * managers review everywhere (partner managers are unscoped unless given a country);
 * a country admin only inside their country. Unknown country = only unscoped reviewers.
 */
export function reviewerMayAct(scopes: RoleScope[], country: string | null): boolean {
  return scopes.some((s) => {
    if (s.role === "super_admin") return true;
    if (s.role !== "country_admin" && s.role !== "partner_manager") return false;
    if (!s.country_code) return true;
    return country !== null && s.country_code === country;
  });
}

export const STATUS_TONE: Record<ApprovalStatus, "info" | "warning" | "success" | "danger" | "secondary"> = {
  draft: "secondary",
  submitted: "warning",
  approved: "success",
  rejected: "danger",
  suspended: "danger",
};

export const STATUS_LABEL: Record<ApprovalStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};
