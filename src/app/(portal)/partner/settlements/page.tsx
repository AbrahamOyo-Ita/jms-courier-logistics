import { EarningsView, type LedgerBalance } from "@/components/rider/earnings-view";
import { getPartnerOrganization } from "@/server/phase6/partner";
import { userDb } from "@/server/db";

export default async function Page() {
  const org = await getPartnerOrganization();
  let earnings: { id: string; amount_minor: number; currency: string; created_at: string; job_id: string }[] = [];
  let payouts: { id: string; amount_minor: number; currency: string; status: string; created_at: string }[] = [];
  let ledger: LedgerBalance[] = [];
  let bankName: string | null = null;
  let bankVerified = false;
  if (org) {
    const db = await userDb();
    const [e, p, a, l] = await Promise.all([
      db
        .from("partner_earnings")
        .select("id,amount_minor,currency,created_at,job_id")
        .eq("partner_org_id", org.id)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("partner_payout_requests")
        .select("id,amount_minor,currency,status,created_at")
        .eq("partner_org_id", org.id)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("partner_applications")
        .select("payout_bank_name,payout_account_name,payout_verified_at")
        .eq("organization_id", org.id)
        .maybeSingle(),
      db.rpc("my_earnings_balances"),
    ]);
    if (e.error || p.error || a.error) throw new Error("Unable to load settlements.");
    ledger = ((l.data ?? []) as (LedgerBalance & { organization_id: string | null })[]).filter(
      (b) => b.organization_id === org.id,
    );
    earnings = e.data ?? [];
    payouts = p.data ?? [];
    bankName = [a.data?.payout_bank_name, a.data?.payout_account_name].filter(Boolean).join(" · ") || null;
    bankVerified = Boolean(a.data?.payout_verified_at);
  }
  return (
    <EarningsView
      title="Company settlements"
      earnings={earnings}
      payouts={payouts}
      bankName={bankName}
      bankVerified={bankVerified}
      ledger={ledger}
      orgId={org?.id}
      isAdmin={org?.isAdmin ?? false}
    />
  );
}
