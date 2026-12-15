import { WalletCards } from "lucide-react";
import { FinanceShell } from "@/components/admin/finance/finance-shell";
import { WalletsView, type LedgerRow, type WalletRow } from "@/components/admin/finance/wallets-view";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Wallets and ledger" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const live = session.kind === "user" && adminConfigured();
  let wallets: WalletRow[] = [];
  let ledger: LedgerRow[] = [];
  if (live) {
    const db = adminDb();
    const [balances, transactions] = await Promise.all([
      db.from("wallet_balances").select("wallet_id,user_id,organization_id,currency,balance_minor").limit(2000),
      db.from("ledger_transactions").select("id,reference,kind,created_at").order("created_at", { ascending: false }).limit(300),
    ]);
    if (balances.error || transactions.error) throw new Error("Unable to load wallets.");
    const userIds = [...new Set((balances.data ?? []).map((b) => b.user_id).filter(Boolean))] as string[];
    const orgIds = [...new Set((balances.data ?? []).map((b) => b.organization_id).filter(Boolean))] as string[];
    const txIds = (transactions.data ?? []).map((t) => t.id);
    const [profiles, orgs, entries] = await Promise.all([
      userIds.length ? db.from("profiles").select("id,full_name").in("id", userIds) : Promise.resolve({ data: [] }),
      orgIds.length ? db.from("organizations").select("id,name").in("id", orgIds) : Promise.resolve({ data: [] }),
      txIds.length ? db.from("ledger_entries").select("transaction_id,account_id,amount_minor").in("transaction_id", txIds) : Promise.resolve({ data: [] }),
    ]);
    const name = new Map<string, string>([...(profiles.data ?? []).map((p) => [p.id, p.full_name || "Customer"] as [string, string]),
      ...(orgs.data ?? []).map((o) => [o.id, o.name] as [string, string])]);
    wallets = (balances.data ?? []).map((b) => ({
      wallet_id: b.wallet_id, currency: b.currency, balance_minor: Number(b.balance_minor),
      owner: name.get(b.user_id ?? b.organization_id) ?? "Unknown", owner_kind: b.user_id ? "Customer" : "Business",
    }));
    const accountIds = [...new Set((entries.data ?? []).map((e) => e.account_id))];
    const { data: accounts } = accountIds.length
      ? await db.from("ledger_accounts").select("id,code,currency,wallet_id").in("id", accountIds) : { data: [] };
    const walletOwner = new Map(wallets.map((w) => [w.wallet_id, w.owner]));
    const accountLabel = new Map((accounts ?? []).map((a) => [a.id, {
      label: a.wallet_id ? `Wallet · ${walletOwner.get(a.wallet_id) ?? "customer"}` : a.code.replace(/_(ngn|ghs)$/, "").replaceAll("_", " "),
      currency: a.currency }]));
    const byTx = new Map<string, LedgerRow["lines"]>();
    for (const e of entries.data ?? []) {
      const acc = accountLabel.get(e.account_id);
      const list = byTx.get(e.transaction_id) ?? [];
      list.push({ account: acc?.label ?? "account", amount_minor: Number(e.amount_minor), currency: acc?.currency ?? "NGN" });
      byTx.set(e.transaction_id, list);
    }
    ledger = (transactions.data ?? []).map((t) => ({ ...t, lines: byTx.get(t.id) ?? [] }));
  }
  return (
    <FinanceShell active="/admin/finance/wallets" icon={WalletCards} title="Wallets and ledger" preview={!live}
      description="Every balance is the sum of its double-entry ledger lines. Each journal entry debits one account and credits another for the same amount, and entries are never edited.">
      <WalletsView wallets={wallets} ledger={ledger} canAdjust={session.user.roles.includes("super_admin")} />
    </FinanceShell>
  );
}
