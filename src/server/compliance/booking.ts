import "server-only";

import {
  declaredTotalMinor,
  needsSenderKyc,
  type DutiesPayer,
  type KycStatus,
} from "@/lib/customs/compliance";
import { adminDb } from "@/server/db";

export type BookingCompliance = {
  international: boolean;
  dutiesPayer: DutiesPayer;
  declaredMinor: number;
  kyc: { required: boolean; status: KycStatus; thresholdMinor: number | null };
};

/**
 * What an international booking needs before payment: the duties disclosure (who pays
 * comes from the route's customs template when JMS has set it) and, for personal senders
 * above the threshold, an approved identity check. Businesses are covered by KYB.
 */
export async function bookingCompliance(input: {
  userId: string | null;
  forBusiness: boolean;
  originCountry: string;
  destinationCountry: string;
  routeIds: string[];
  currency: "NGN" | "GHS";
  parcels: { quantity?: number; items: { declaredValueMinor: number }[] }[];
}): Promise<BookingCompliance> {
  const international = input.originCountry !== input.destinationCountry;
  const declaredMinor = declaredTotalMinor(input.parcels);
  if (!international)
    return { international, dutiesPayer: null, declaredMinor, kyc: { required: false, status: "none", thresholdMinor: null } };
  const db = adminDb();
  const [{ data: routes }, { data: setting }, kycRow] = await Promise.all([
    input.routeIds.length
      ? db.from("routes").select("customs_template_id").in("id", input.routeIds)
      : Promise.resolve({ data: [] as { customs_template_id: string | null }[] }),
    db.from("compliance_settings").select("kyc_threshold_minor").eq("currency", input.currency).maybeSingle(),
    input.userId
      ? db.from("sender_kyc").select("status").eq("user_id", input.userId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  let dutiesPayer: DutiesPayer = null;
  const templateIds = [...new Set((routes ?? []).map((r) => r.customs_template_id).filter((x): x is string => Boolean(x)))];
  if (templateIds.length) {
    const { data: templates } = await db.from("customs_templates").select("content").in("id", templateIds);
    const payers = new Set((templates ?? []).map((t) => (t.content as Record<string, unknown> | null)?.duties_payer));
    if (payers.size === 1) {
      const p = [...payers][0];
      dutiesPayer = p === "sender" || p === "receiver" ? p : null;
    }
  }
  const status = ((kycRow.data as { status?: string } | null)?.status ?? "none") as KycStatus;
  // No threshold row means the rule can't be evaluated safely: require the check.
  const thresholdMinor = setting ? Number(setting.kyc_threshold_minor) : 0;
  return {
    international,
    dutiesPayer,
    declaredMinor,
    kyc: {
      required: needsSenderKyc({ international, forBusiness: input.forBusiness, declaredMinor, thresholdMinor, status }),
      status,
      thresholdMinor: setting ? thresholdMinor : null,
    },
  };
}
