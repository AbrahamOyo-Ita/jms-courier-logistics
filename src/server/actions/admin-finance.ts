"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseProviderExport, reconcile, exportPeriod, type JmsRecord, type ReconcileIssue } from "@/lib/finance/reconcile";
import { COUNTER_METHODS, isRefundable, MAX_RECEIPT } from "@/lib/payments/counter";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { executeRefund, refreshRefund } from "@/server/finance/settle";
import { counterProblem } from "@/server/payments/counter";
import { recordAudit } from "@/server/security/audit";

/**
 * Phase 5 finance operations. Every action is limited to finance staff, writes through
 * the service role and is recorded in the audit log (A5 rule 11). Money is integer minor
 * units throughout (A5 rule 6); wallet changes go through the double-entry ledger (rule 7).
 */

const FINANCE = ["super_admin", "finance_officer"] as const;
type Result = { ok: true; message: string } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });
const currency = z.enum(["NGN", "GHS"]);
const minor = z.number().int().positive().max(1_000_000_000_00);

function refresh() {
  revalidatePath("/admin/finance");
  revalidatePath("/admin/finance/refunds");
  revalidatePath("/admin/finance/wallets");
  revalidatePath("/admin/claims");
}

/** What can still be refunded on a payment: paid amount minus refunds open or done. */
async function refundable(paymentId: string) {
  const db = adminDb();
  const [{ data: payment }, { data: refunds }] = await Promise.all([
    db.from("payments").select("id,amount_minor,currency,status,provider,shipment_id").eq("id", paymentId).maybeSingle(),
    db.from("refunds").select("amount_minor").eq("payment_id", paymentId).in("status", ["requested", "processing", "completed"]),
  ]);
  if (!payment) return null;
  const used = (refunds ?? []).reduce((n, r) => n + Number(r.amount_minor), 0);
  return { payment, available: Number(payment.amount_minor) - used };
}

// ---------------------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------------------

export async function createRefund(input: unknown): Promise<Result> {
  const parsed = z.object({ shipmentId: z.uuid(), amountMinor: minor, reason: z.string().trim().min(5).max(1000) }).safeParse(input);
  if (!parsed.success) return fail("Enter an amount and a reason of at least 5 characters.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const { data: payment } = await adminDb().from("payments").select("id").eq("shipment_id", parsed.data.shipmentId).maybeSingle();
  if (!payment) return fail("This shipment has no payment to refund.");
  const state = await refundable(payment.id);
  if (!state || state.payment.status !== "verified") return fail("The payment is not in a refundable state.");
  if (parsed.data.amountMinor > state.available) return fail("The amount is more than what is left to refund on this payment.");
  const row = {
    payment_id: payment.id, reference: `JMSREF-${crypto.randomUUID()}`, amount_minor: parsed.data.amountMinor,
    currency: state.payment.currency, reason: parsed.data.reason, requested_by: access.actor.id,
  };
  const { data, error } = await adminDb().from("refunds").insert(row).select("id").single();
  if (error || !data) return fail("Could not create the refund.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "refund_requested",
    entityType: "refund", entityId: data.id, after: row });
  refresh(); revalidatePath(`/admin/shipments/${parsed.data.shipmentId}`);
  return { ok: true, message: "Refund created. A second finance colleague approves and sends it." };
}

/** Send a refund to the provider. Four-eyes: not by the person who requested it, unless super admin. */
export async function approveRefund(refundId: unknown): Promise<Result> {
  if (!z.uuid().safeParse(refundId).success) return fail("Invalid refund.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const db = adminDb();
  const { data: before } = await db.from("refunds").select("*").eq("id", refundId as string).maybeSingle();
  if (!before) return fail("Refund not found.");
  if (before.requested_by === access.actor.id && !access.actor.roles.includes("super_admin"))
    return fail("Another finance colleague must approve a refund you requested.");
  const result = await executeRefund(before.id);
  const { data: after } = await db.from("refunds").select("*").eq("id", before.id).maybeSingle();
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "refund_approved",
    entityType: "refund", entityId: before.id, before, after: { ...after, result } });
  refresh();
  if (!result.ok) return result;
  return { ok: true, message: result.message ?? (result.status === "completed" ? "Refund completed." : "Refund sent. The provider is processing it.") };
}

export async function cancelRefund(input: unknown): Promise<Result> {
  const parsed = z.object({ refundId: z.uuid(), reason: z.string().trim().min(3).max(500) }).safeParse(input);
  if (!parsed.success) return fail("Give a reason.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const db = adminDb();
  const { data: before } = await db.from("refunds").select("*").eq("id", parsed.data.refundId).maybeSingle();
  const { data: after } = await db.from("refunds").update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", parsed.data.refundId).eq("status", "requested").select("*").maybeSingle();
  if (!after) return fail("Only a refund that has not been sent can be cancelled.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "refund_cancelled",
    entityType: "refund", entityId: after.id, before, after: { ...after, reason: parsed.data.reason } });
  refresh();
  return { ok: true, message: "Refund cancelled." };
}

export async function checkRefund(refundId: unknown): Promise<Result> {
  if (!z.uuid().safeParse(refundId).success) return fail("Invalid refund.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const result = await refreshRefund(refundId as string);
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "refund_status_checked",
    entityType: "refund", entityId: refundId as string, after: result });
  refresh();
  return result.ok ? { ok: true, message: `Status: ${result.status}.` } : result;
}

// ---------------------------------------------------------------------------------------
// Balance charges after re-weighing
// ---------------------------------------------------------------------------------------

export async function waiveBalanceCharge(input: unknown): Promise<Result> {
  const parsed = z.object({ chargeId: z.uuid(), reason: z.string().trim().min(5).max(500) }).safeParse(input);
  if (!parsed.success) return fail("Give a reason of at least 5 characters.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const db = adminDb();
  const { data: before } = await db.from("balance_charges").select("*").eq("id", parsed.data.chargeId).maybeSingle();
  const { data: after } = await db.from("balance_charges").update({ status: "waived" })
    .eq("id", parsed.data.chargeId).eq("status", "pending").select("*").maybeSingle();
  if (!after) return fail("Only an unpaid balance can be waived.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "balance_charge_waived",
    entityType: "balance_charge", entityId: after.id, before, after: { ...after, reason: parsed.data.reason } });
  refresh();
  return { ok: true, message: "Balance waived." };
}

/** A walk-in customer has no account to pay from, so staff take the balance and record it. */
export async function collectBalanceCharge(input: unknown): Promise<Result> {
  const parsed = z.object({ chargeId: z.uuid(), method: z.enum(COUNTER_METHODS), receipt: z.string().trim().max(MAX_RECEIPT) }).safeParse(input);
  if (!parsed.success) return fail("Choose how the customer paid.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const db = adminDb();
  const { chargeId, method, receipt } = parsed.data;
  const { data: before } = await db.from("balance_charges").select("*").eq("id", chargeId).maybeSingle();
  if (!before || before.user_id) return fail("This customer pays the balance from their JMS account.");
  const { data: paid, error } = await db.rpc("collect_balance_at_counter", {
    p_charge_id: chargeId, p_method: method, p_receipt: receipt, p_staff: access.actor.id });
  if (error) return fail(counterProblem(error));
  if (!paid) return fail("Only an unpaid balance can be collected.");
  const { data: after } = await db.from("balance_charges").select("*").eq("id", chargeId).maybeSingle();
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "balance_charge_collected",
    entityType: "balance_charge", entityId: chargeId, before, after });
  refresh();
  return { ok: true, message: "Payment recorded." };
}

// ---------------------------------------------------------------------------------------
// Claim payouts
// ---------------------------------------------------------------------------------------

export async function payClaim(input: unknown): Promise<Result> {
  const parsed = z.object({ claimId: z.uuid(), method: z.enum(["refund", "wallet"]) }).safeParse(input);
  if (!parsed.success) return fail("Choose how to pay this claim.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const db = adminDb();
  const { data: claim } = await db.from("claims").select("*").eq("id", parsed.data.claimId).maybeSingle();
  if (!claim || claim.status !== "approved") return fail("Only an approved claim can be paid.");
  if (claim.claimant_user_id === access.actor.id) return fail("You cannot pay your own claim.");
  // Four eyes, like refunds: whoever approved the claim does not also send the money.
  if (claim.assigned_to === access.actor.id && !access.actor.roles.includes("super_admin"))
    return fail("Another finance colleague must pay a claim you approved.");
  const amount = Number(claim.approved_amount_minor ?? 0);
  if (!amount || !claim.currency) return fail("The claim has no approved amount.");

  // Postgres refuses a second payout too; this gives the clear message.
  const { data: open } = await db.from("refunds").select("id").eq("claim_id", claim.id)
    .in("status", ["requested", "processing", "completed"]).limit(1);
  if (open?.length) return fail("A refund for this claim already exists. Check it under Refunds.");

  if (parsed.data.method === "refund") {
    const { data: payment } = await db.from("payments").select("id").eq("shipment_id", claim.shipment_id).maybeSingle();
    if (!payment) return fail("The shipment has no card or bank payment. Pay the claim to the customer's wallet instead.");
    const state = await refundable(payment.id);
    if (!state || state.payment.status !== "verified" || !isRefundable(state.payment.provider))
      return fail("The original payment cannot be refunded. Pay to the wallet instead.");
    if (state.payment.currency !== claim.currency) return fail("The claim currency differs from the payment currency.");
    if (amount > state.available) return fail("The approved amount is more than what is left on the original payment. Pay to the wallet instead.");
    const row = { payment_id: payment.id, claim_id: claim.id, reference: `JMSREF-${crypto.randomUUID()}`,
      amount_minor: amount, currency: claim.currency, reason: `Claim payout (${claim.kind})`, requested_by: access.actor.id };
    const { data: refund, error } = await db.from("refunds").insert(row).select("id").single();
    if (error || !refund) return fail("Could not create the claim refund.");
    // The claim decision was the first approval; sending it now is the second.
    const result = await executeRefund(refund.id);
    await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "claim_paid_by_refund",
      entityType: "claim", entityId: claim.id, before: claim, after: { refund: row, result } });
    refresh(); revalidatePath(`/admin/claims/${claim.id}`);
    if (!result.ok) return result;
    return { ok: true, message: result.status === "completed" ? "Refund completed and the claim is marked paid." :
      "Refund sent. The claim is marked paid when the provider confirms it." };
  }

  // Wallet credit: claims expense → customer's wallet, idempotent on the claim id.
  if (!claim.claimant_user_id) return fail("The claim has no claimant account to credit.");
  const { data: walletAccount, error: walletError } = await db.rpc("ensure_wallet_account", {
    p_user_id: claim.claimant_user_id, p_organization_id: null, p_currency: claim.currency });
  const { data: expense } = await db.rpc("system_ledger_account", { p_kind: "claims_expense", p_currency: claim.currency });
  if (walletError || !walletAccount || !expense) return fail("Could not open the customer's wallet.");
  const { error: postError } = await db.rpc("post_wallet_transfer", {
    p_reference: `claim:${claim.id}`, p_kind: "claim_payout", p_debit_account: expense,
    p_credit_account: walletAccount, p_amount_minor: amount });
  if (postError) return fail("Could not credit the wallet.");
  const { data: after } = await db.from("claims").update({ status: "paid", updated_at: new Date().toISOString() })
    .eq("id", claim.id).eq("status", "approved").select("*").maybeSingle();
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "claim_paid_to_wallet",
    entityType: "claim", entityId: claim.id, before: claim, after: after ?? { status: "paid" } });
  refresh(); revalidatePath(`/admin/claims/${claim.id}`);
  return { ok: true, message: "The customer's wallet was credited and the claim is marked paid." };
}

// ---------------------------------------------------------------------------------------
// Wallets and credit limits
// ---------------------------------------------------------------------------------------

/** Manual wallet correction through the adjustments account. Super admin only. */
export async function adjustWallet(input: unknown): Promise<Result> {
  const parsed = z.object({
    walletId: z.uuid(), direction: z.enum(["credit", "debit"]), amountMinor: minor,
    reason: z.string().trim().min(10).max(500),
  }).safeParse(input);
  if (!parsed.success) return fail("Enter an amount and a reason of at least 10 characters.");
  const access = await requireStaffActor(["super_admin"]);
  if (!access.ok) return fail("Only a super admin can adjust a wallet.");
  const db = adminDb();
  const { data: wallet } = await db.from("wallets").select("id,user_id,organization_id,currency").eq("id", parsed.data.walletId).maybeSingle();
  if (!wallet) return fail("Wallet not found.");
  const [{ data: account }, { data: adjustments }] = await Promise.all([
    db.rpc("ensure_wallet_account", { p_user_id: wallet.user_id, p_organization_id: wallet.organization_id, p_currency: wallet.currency }),
    db.rpc("system_ledger_account", { p_kind: "adjustments", p_currency: wallet.currency }),
  ]);
  if (!account || !adjustments) return fail("Could not open the ledger accounts.");
  const { data: before } = await db.from("wallet_balances").select("balance_minor").eq("wallet_id", wallet.id).maybeSingle();
  const reference = `adjust:${crypto.randomUUID()}`;
  const credit = parsed.data.direction === "credit";
  const { error } = await db.rpc("post_wallet_transfer", {
    p_reference: reference, p_kind: "manual_adjustment",
    p_debit_account: credit ? adjustments : account, p_credit_account: credit ? account : adjustments,
    p_amount_minor: parsed.data.amountMinor });
  if (error) return fail(/Insufficient/.test(error.message) ? "The wallet balance is too low for this debit." : "Could not post the adjustment.");
  const { data: after } = await db.from("wallet_balances").select("balance_minor").eq("wallet_id", wallet.id).maybeSingle();
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "wallet_adjusted",
    entityType: "wallet", entityId: wallet.id, before, after: { ...after, reference, ...parsed.data } });
  refresh();
  return { ok: true, message: "Adjustment posted to the ledger." };
}

export async function setCreditLimit(input: unknown): Promise<Result> {
  const parsed = z.object({ organizationId: z.uuid(), currency, limitMinor: z.number().int().min(0).max(1_000_000_000_00) }).safeParse(input);
  if (!parsed.success) return fail("Enter a valid limit.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");
  const db = adminDb();
  const { data: org } = await db.from("organizations").select("id,kind,status").eq("id", parsed.data.organizationId).maybeSingle();
  if (!org || org.kind !== "merchant") return fail("Credit limits apply to business accounts only.");
  if (org.status !== "approved" && parsed.data.limitMinor > 0) return fail("Approve the business (KYB) before giving it credit.");
  const { data: before } = await db.from("credit_limits").select("*").eq("organization_id", org.id).maybeSingle();
  const row = { organization_id: org.id, currency: parsed.data.currency, limit_minor: parsed.data.limitMinor,
    updated_by: access.actor.id, updated_at: new Date().toISOString() };
  const { error } = await db.from("credit_limits").upsert(row, { onConflict: "organization_id" });
  if (error) return fail("Could not save the credit limit.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "credit_limit_set",
    entityType: "organization", entityId: org.id, before, after: row });
  revalidatePath("/admin/finance/credit"); revalidatePath(`/admin/customers/${org.id}`);
  return { ok: true, message: parsed.data.limitMinor === 0 ? "Credit removed." : "Credit limit saved." };
}

// ---------------------------------------------------------------------------------------
// Reconciliation
// ---------------------------------------------------------------------------------------

const MAX_EXPORT_BYTES = 5_000_000;

export async function runReconciliation(formData: FormData): Promise<Result & { runId?: string }> {
  const provider = z.enum(["paystack", "flutterwave"]).safeParse(formData.get("provider"));
  const file = formData.get("file");
  if (!provider.success || !(file instanceof File) || file.size === 0) return fail("Choose the provider and a CSV export.");
  if (file.size > MAX_EXPORT_BYTES) return fail("The export is larger than 5 MB. Export a shorter period.");
  if (!/\.csv$/i.test(file.name)) return fail("Upload the export as a .csv file.");
  const access = await requireStaffActor(FINANCE);
  if (!access.ok) return fail("Finance access required.");

  const parsed = parseProviderExport(await file.text());
  if (!parsed.rows.length) return fail(parsed.errors[0] ?? "No transactions found in the file.");
  const period = exportPeriod(parsed.rows);
  const db = adminDb();

  // JMS side: payments and balance charges on this provider, for the export's period
  // (with a day either side for time zones), plus every reference named in the file.
  const refs = [...new Set(parsed.rows.map((r) => r.reference).filter((r) => /^JMS(ADJ)?-/.test(r)))];
  const from = period ? new Date(Date.parse(period.from) - 86_400_000).toISOString() : null;
  const to = period ? new Date(Date.parse(period.to) + 86_400_000).toISOString() : null;
  const payQuery = db.from("payments").select("reference,amount_minor,currency,status,initialized_at").eq("provider", provider.data);
  const chargeQuery = db.from("balance_charges").select("reference,amount_minor,currency,status,created_at,provider");
  const [inPeriod, named, chargesInPeriod, chargesNamed] = await Promise.all([
    from && to ? payQuery.gte("initialized_at", from).lte("initialized_at", to).limit(10_000) : Promise.resolve({ data: [] }),
    refs.length ? db.from("payments").select("reference,amount_minor,currency,status,initialized_at").in("reference", refs.slice(0, 1000)) : Promise.resolve({ data: [] }),
    from && to ? chargeQuery.gte("created_at", from).lte("created_at", to).limit(10_000) : Promise.resolve({ data: [] }),
    refs.length ? db.from("balance_charges").select("reference,amount_minor,currency,status,created_at,provider").in("reference", refs.slice(0, 1000)) : Promise.resolve({ data: [] }),
  ]);
  const records = new Map<string, JmsRecord>();
  for (const p of [...(inPeriod.data ?? []), ...(named.data ?? [])])
    records.set(p.reference, { reference: p.reference, amountMinor: Number(p.amount_minor), currency: p.currency,
      state: p.status === "verified" || p.status === "refunded" ? "paid" : p.status === "failed" ? "failed" : "open",
      createdAt: p.initialized_at });
  for (const c of [...(chargesInPeriod.data ?? []), ...(chargesNamed.data ?? [])]) {
    // A charge belongs to the provider for its currency; skip ones paid on the other rail.
    if (c.provider && c.provider !== provider.data) continue;
    if (!c.provider && (provider.data === "paystack") !== (c.currency === "NGN")) continue;
    records.set(c.reference, { reference: c.reference, amountMinor: Number(c.amount_minor), currency: c.currency,
      state: c.status === "paid" ? "paid" : c.status === "pending" ? "open" : "failed", createdAt: c.created_at });
  }

  const result = reconcile(parsed.rows, [...records.values()]);
  const count = (kinds: ReconcileIssue["kind"][]) => result.issues.filter((i) => kinds.includes(i.kind)).length;
  const run = {
    provider: provider.data, file_name: file.name.slice(0, 200),
    period_from: period?.from.slice(0, 10) ?? null, period_to: period?.to.slice(0, 10) ?? null,
    row_count: result.rows, matched: result.matched,
    mismatched: count(["amount_mismatch", "currency_mismatch", "paid_not_recorded", "recorded_not_paid"]),
    missing_in_jms: count(["missing_in_jms"]), missing_in_provider: count(["missing_in_export"]),
    results: { issues: result.issues.slice(0, 2000), totals: result.totals, ignored: result.ignored, parseErrors: parsed.errors.slice(0, 200) },
    run_by: access.actor.id,
  };
  const { data, error } = await db.from("reconciliation_runs").insert(run).select("id").single();
  if (error || !data) return fail("Could not save the reconciliation run.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "reconciliation_run",
    entityType: "reconciliation_run", entityId: data.id,
    after: { provider: run.provider, file_name: run.file_name, row_count: run.row_count, matched: run.matched,
      mismatched: run.mismatched, missing_in_jms: run.missing_in_jms, missing_in_provider: run.missing_in_provider } });
  revalidatePath("/admin/finance/reconciliation");
  const issues = result.issues.length;
  return { ok: true, runId: data.id, message: issues ? `${result.matched} matched, ${issues} to review.` : `All ${result.matched} transactions match.` };
}
