import { z } from "zod";

/**
 * KYC / KYB documents. Mirrors the `verification_documents` constraints in
 * supabase/migrations/20261214000000_auth_roles.sql (kinds, content types, 10 MB, and
 * `<owner user id>/<uuid>.<ext>` paths inside the private `kyc` bucket).
 */

export const KYC_BUCKET = "kyc";

export const KYC_KINDS = [
  "cac_certificate",
  "director_id",
  "proof_of_address",
  "id_card",
  "drivers_licence",
  "vehicle_registration",
  "selfie",
  "operating_licence",
  "insurance_certificate",
] as const;
export type KycKind = (typeof KYC_KINDS)[number];

export const KYC_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type KycContentType = (typeof KYC_CONTENT_TYPES)[number];

export const KYC_MAX_BYTES = 10 * 1024 * 1024;

export const KYC_EXTENSION: Record<KycContentType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Documents that belong to an organization (business KYB or partner company). */
export const ORG_KYC_KINDS: readonly KycKind[] = [
  "cac_certificate",
  "director_id",
  "proof_of_address",
  "operating_licence",
  "insurance_certificate",
];

export type KycKindMeta = {
  label: string;
  hint: string;
  /** Which camera to open: front for the selfie, rear for documents. */
  camera: "user" | "environment";
  guide: "id-card" | "selfie" | "none";
  /** PDFs make sense for certificates, not for a selfie. */
  allowPdf: boolean;
};

export const KYC_KIND_META: Record<KycKind, KycKindMeta> = {
  cac_certificate: {
    label: "CAC certificate or equivalent",
    hint: "Certificate of incorporation or business name registration. Outside Nigeria, your country's equivalent.",
    camera: "environment",
    guide: "none",
    allowPdf: true,
  },
  director_id: {
    label: "Director's ID",
    hint: "National ID (NIN slip or card), international passport, voter's card or driver's licence of a director.",
    camera: "environment",
    guide: "id-card",
    allowPdf: true,
  },
  proof_of_address: {
    label: "Proof of business address",
    hint: "A utility bill, bank statement or tenancy agreement from the last 3 months showing the business address.",
    camera: "environment",
    guide: "none",
    allowPdf: true,
  },
  id_card: {
    label: "Government ID",
    hint: "National ID (NIN slip or card), international passport or voter's card. All four corners in view, no glare.",
    camera: "environment",
    guide: "id-card",
    allowPdf: true,
  },
  drivers_licence: {
    label: "Driver's licence",
    hint: "The front of your valid driver's or rider's licence, with all four corners in view.",
    camera: "environment",
    guide: "id-card",
    allowPdf: true,
  },
  vehicle_registration: {
    label: "Vehicle papers",
    hint: "Vehicle licence or proof of ownership.",
    camera: "environment",
    guide: "none",
    allowPdf: true,
  },
  selfie: {
    label: "Selfie",
    hint: "Face the camera in good light, no hat or sunglasses. We compare it with your ID.",
    camera: "user",
    guide: "selfie",
    allowPdf: false,
  },
  operating_licence: {
    label: "Operating licence",
    hint: "Your courier or freight operating licence (for example, NIPOST courier licence in Nigeria).",
    camera: "environment",
    guide: "none",
    allowPdf: true,
  },
  insurance_certificate: {
    label: "Insurance certificate (optional)",
    hint: "Goods-in-transit or fleet insurance, if you have it.",
    camera: "environment",
    guide: "none",
    allowPdf: true,
  },
};

export function acceptedTypes(kind: KycKind): KycContentType[] {
  return KYC_KIND_META[kind].allowPdf
    ? [...KYC_CONTENT_TYPES]
    : KYC_CONTENT_TYPES.filter((t) => t !== "application/pdf");
}

const uuid = z.uuid({ message: "Invalid organization" });

const base = z.object({
  kind: z.enum(KYC_KINDS, { message: "Unknown document type" }),
  contentType: z.enum(KYC_CONTENT_TYPES, { message: "Upload a JPG, PNG, WebP or PDF file" }),
  size: z.number().int().min(1, "The file is empty").max(KYC_MAX_BYTES, "Files must be 10 MB or smaller"),
  organizationId: uuid.optional(),
});

function rules<T extends z.infer<typeof base>>(v: T, ctx: z.RefinementCtx) {
  if (!acceptedTypes(v.kind).includes(v.contentType)) {
    ctx.addIssue({ code: "custom", path: ["contentType"], message: "Use a photo (JPG, PNG or WebP) for this one" });
  }
  const orgKind = ORG_KYC_KINDS.includes(v.kind);
  if (orgKind && !v.organizationId) {
    ctx.addIssue({ code: "custom", path: ["organizationId"], message: "Save your company details first" });
  }
  if (!orgKind && v.organizationId) {
    ctx.addIssue({ code: "custom", path: ["organizationId"], message: "This document belongs to you, not a company" });
  }
}

export const kycUploadRequestSchema = base.superRefine(rules);
export type KycUploadRequest = z.infer<typeof kycUploadRequestSchema>;

const PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;

export const kycConfirmSchema = base.extend({ path: z.string().regex(PATH_RE, "Invalid upload") }).superRefine(rules);
export type KycConfirm = z.infer<typeof kycConfirmSchema>;

export function kycPath(userId: string, id: string, contentType: KycContentType): string {
  return `${userId}/${id}.${KYC_EXTENSION[contentType]}`;
}

/** The path is inside the caller's own folder and its extension matches the declared type. */
export function isOwnKycPath(path: string, userId: string, contentType: KycContentType): boolean {
  if (!PATH_RE.test(path)) return false;
  const [folder, file] = path.split("/");
  return folder === userId.toLowerCase() && file!.endsWith(`.${KYC_EXTENSION[contentType]}`);
}

/** A document the applicant has uploaded (what the UI needs; never the bytes). */
export type KycDocument = {
  id: string;
  kind: KycKind;
  contentType: KycContentType;
  size: number;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  organizationId: string | null;
  /** Short-lived signed URL for the owner's preview, when available. */
  previewUrl?: string | null;
};
