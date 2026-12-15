import type { ApprovalStatus } from "@/lib/auth/access";
import type { VerifiedPayout } from "./bank";
import type { CourierDraftValues, CourierStepId } from "./courier";
import type { KycDocument } from "./kyc";
import type { RiderDraftValues, RiderStepId } from "./rider";

/** What the application pages load for the signed-in applicant (all RLS-scoped). */

export type RiderApplicationView = {
  /** null: not started yet. */
  status: ApprovalStatus | null;
  currentStep: RiderStepId;
  values: RiderDraftValues;
  reviewNote: string | null;
  payout: VerifiedPayout | null;
  phone: { verified: boolean; number: string | null };
  fullName: string;
  documents: KycDocument[];
};

export type CourierApplicationView = {
  organizationId: string | null;
  status: ApprovalStatus | null;
  currentStep: CourierStepId;
  values: CourierDraftValues;
  reviewNote: string | null;
  payout: VerifiedPayout | null;
  documents: KycDocument[];
};

export type BusinessVerificationView = {
  organizationId: string;
  status: ApprovalStatus;
  name: string;
  businessType: string | null;
  registrationNumber: string | null;
  address: string | null;
  countryCode: string;
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  canSubmit: boolean;
  documents: KycDocument[];
};

export type ApplicationSummary = {
  kind: "rider" | "partner" | "merchant";
  status: ApprovalStatus;
  /** Company or business name, for partner and merchant. */
  name: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
};
