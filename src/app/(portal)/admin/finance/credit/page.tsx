import { Landmark } from "lucide-react";
import { CreditLimits, type CreditRow } from "@/components/admin/finance/credit-limits";
import { FinanceShell } from "@/components/admin/finance/finance-shell";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Credit limits" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const live = session.kind === "user" && adminConfigured();
  let rows: CreditRow[] = [];
  if (live) {
    const db = adminDb();
    const [orgs, limits] = await Promise.all([
      db.from("organizations").select("id,name,status,country_code").eq("kind", "merchant").order("name").limit(1000),
      db.from("credit_limits").select("organization_id,currency,limit_minor,updated_at"),
    ]);
    if (orgs.error || limits.error) throw new Error("Unable to load credit limits.");
    const byOrg = new Map((limits.data ?? []).map((l) => [l.organization_id, l]));
    rows = (orgs.data ?? []).map((o) => {
      const l = byOrg.get(o.id);
      return { ...o, limit_minor: l ? Number(l.limit_minor) : null, currency: l?.currency ?? null, updated_at: l?.updated_at ?? null };
    });
  }
  return (
    <FinanceShell active="/admin/finance/credit" icon={Landmark} title="Credit limits" preview={!live}
      description="Post-paid credit for approved business accounts. Merchants book on credit up to this limit and settle by monthly invoice (merchant billing arrives with the business portal in Phase 7).">
      <CreditLimits rows={rows} />
    </FinanceShell>
  );
}
