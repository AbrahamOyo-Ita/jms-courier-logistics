import type { LimitRule } from "@/server/security/rate-limit";

/**
 * Rate limits for application actions (in addition to AUTH_LIMITS.bankResolvePerUser).
 * Generous enough for a real applicant, tight enough to stop scripted abuse of
 * storage and the database.
 */
export const APPLICATION_LIMITS = {
  kycUploadPerUser: { max: 40, windowSeconds: 60 * 60 },
  saveStepPerUser: { max: 120, windowSeconds: 10 * 60 },
  submitPerUser: { max: 10, windowSeconds: 60 * 60 },
} satisfies Record<string, LimitRule>;
