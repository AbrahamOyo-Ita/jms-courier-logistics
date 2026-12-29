import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { EarningsView, type LedgerBalance } from "@/components/rider/earnings-view";

export default async function Page() {
  const session = await getPortalSession();
  let earnings: never[] | { id: string; amount_minor: number; currency: string; created_at: string; job_id: string }[] =
    [];
  let payouts: never[] | { id: string; amount_minor: number; currency: string; status: string; created_at: string }[] =
    [];
  let ledger: LedgerBalance[] = [];
  let bankName: string | null = null;
  let bankVerified = false;
  if (session.kind === "user") {
    const db = await userDb();
    const [e, p, a, l] = await Promise.all([
      db
        .from("partner_earnings")
        .select("id,amount_minor,currency,created_at,job_id")
        .eq("rider_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("partner_payout_requests")
        .select("id,amount_minor,currency,status,created_at")
        .eq("rider_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("rider_applications")
        .select("payout_account_name,payout_bank_name,payout_verified_at")
        .eq("user_id", session.user.id)
        .maybeSingle(),
      db.rpc("my_earnings_balances"),
    ]);
    if (e.error || p.error || a.error) throw new Error("Unable to load earnings.");
    ledger = ((l.data ?? []) as (LedgerBalance & { organization_id: string | null })[]).filter(
      (b) => b.organization_id === null,
    );
    earnings = e.data ?? [];
    payouts = p.data ?? [];
    bankName = [a.data?.payout_bank_name, a.data?.payout_account_name].filter(Boolean).join(" · ") || null;
    bankVerified = Boolean(a.data?.payout_verified_at);
  }
  return (
    <EarningsView
      title="Your earnings"
      earnings={earnings}
      payouts={payouts}
      bankName={bankName}
      bankVerified={bankVerified}
      ledger={ledger}
    />
  );
}
