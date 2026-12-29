/**
 * Reconcile a provider's transaction export (Paystack or Flutterwave CSV) against JMS
 * payment records. Pure: no I/O, so it is unit-tested and runs the same on the server.
 *
 * Export amounts are in major units ("2,500.00"); they are converted to minor units by
 * string parsing, never through floating point (A5 rule 6).
 *
 * Header names differ between providers and dashboard versions, so each field accepts a
 * list of aliases. [PLACEHOLDER] Confirm against a real export from the JMS accounts
 * (docs/placeholders.md).
 */

export type Currency = "NGN" | "GHS";

export type ExportRow = {
  line: number;
  reference: string;
  amountMinor: number;
  currency: string;
  status: "success" | "failed" | "other";
  date: string | null;
};

export type JmsRecord = {
  reference: string;
  amountMinor: number;
  currency: Currency;
  /** paid: verified/refunded payment or paid balance charge. open: started but not paid. */
  state: "paid" | "open" | "failed";
  createdAt: string;
};

export type ReconcileIssue =
  | { kind: "amount_mismatch"; reference: string; line: number; providerMinor: number; jmsMinor: number; currency: string }
  | { kind: "currency_mismatch"; reference: string; line: number; providerCurrency: string; jmsCurrency: string }
  | { kind: "paid_not_recorded"; reference: string; line: number; amountMinor: number; currency: string }
  | { kind: "recorded_not_paid"; reference: string; line: number; amountMinor: number; currency: string }
  | { kind: "missing_in_jms"; reference: string; line: number; amountMinor: number; currency: string }
  | { kind: "missing_in_export"; reference: string; amountMinor: number; currency: string };

export type ReconcileResult = {
  rows: number;
  matched: number;
  ignored: number;
  issues: ReconcileIssue[];
  totals: Record<string, { providerMinor: number; jmsMinor: number }>;
};

const ALIASES = {
  reference: ["reference", "transaction reference", "tx_ref", "txref", "merchant reference", "transaction ref", "payment reference"],
  amount: ["amount", "amount paid", "charged amount", "transaction amount", "amount charged"],
  currency: ["currency"],
  status: ["status", "transaction status"],
  date: ["transaction date", "date", "paid at", "created at", "created_at", "paid_at"],
} as const;

/** RFC 4180 CSV: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

/** "2,500.5" → 250050. Returns null for anything that is not a plain decimal amount. */
export function majorToMinor(value: string): number | null {
  const cleaned = value.replace(/[,\s]/g, "").replace(/^(NGN|GHS|₦|GH₵|GH¢)/i, "");
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!m) return null;
  const minor = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(minor)) return null;
  return m[1] ? -minor : minor;
}

function normaliseStatus(value: string): ExportRow["status"] {
  const v = value.trim().toLowerCase();
  if (["success", "successful", "succeeded", "completed", "paid"].includes(v)) return "success";
  if (["failed", "abandoned", "reversed", "cancelled", "declined", "error"].includes(v)) return "failed";
  return "other";
}

export type ParsedExport = { rows: ExportRow[]; errors: string[] };

export function parseProviderExport(text: string): ParsedExport {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], errors: ["The file has no transaction rows."] };
  const header = table[0]!.map((h) => h.trim().toLowerCase());
  const find = (names: readonly string[]) => header.findIndex((h) => names.includes(h));
  const col = {
    reference: find(ALIASES.reference),
    amount: find(ALIASES.amount),
    currency: find(ALIASES.currency),
    status: find(ALIASES.status),
    date: find(ALIASES.date),
  };
  const missing = (["reference", "amount", "currency", "status"] as const).filter((k) => col[k] < 0);
  if (missing.length) return { rows: [], errors: [`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`] };
  const rows: ExportRow[] = [];
  const errors: string[] = [];
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const amountMinor = majorToMinor(cells[col.amount] ?? "");
    const reference = (cells[col.reference] ?? "").trim();
    if (!reference || amountMinor === null) {
      errors.push(`Line ${line}: unreadable reference or amount.`);
      return;
    }
    rows.push({
      line,
      reference,
      amountMinor,
      currency: (cells[col.currency] ?? "").trim().toUpperCase(),
      status: normaliseStatus(cells[col.status] ?? ""),
      date: col.date >= 0 ? (cells[col.date] ?? "").trim() || null : null,
    });
  });
  return { rows, errors };
}

const JMS_REFERENCE = /^JMS(ADJ)?-[0-9a-f-]{36}$/;

/**
 * Compare. Rows whose reference is not a JMS reference (other businesses on the same
 * provider account) are ignored. `jms` should hold the JMS records for the export's
 * period; any paid record absent from the export is reported as missing_in_export.
 */
export function reconcile(exportRows: ExportRow[], jms: JmsRecord[]): ReconcileResult {
  const byRef = new Map(jms.map((r) => [r.reference, r]));
  const seen = new Set<string>();
  const issues: ReconcileIssue[] = [];
  const totals: ReconcileResult["totals"] = {};
  const add = (currency: string, key: "providerMinor" | "jmsMinor", amount: number) => {
    totals[currency] ??= { providerMinor: 0, jmsMinor: 0 };
    totals[currency][key] += amount;
  };
  let matched = 0;
  let ignored = 0;

  for (const row of exportRows) {
    if (!JMS_REFERENCE.test(row.reference)) { ignored++; continue; }
    if (row.status === "other") { ignored++; continue; }
    const record = byRef.get(row.reference);
    if (row.status === "success") add(row.currency, "providerMinor", row.amountMinor);
    if (!record) {
      if (row.status === "success")
        issues.push({ kind: "missing_in_jms", reference: row.reference, line: row.line, amountMinor: row.amountMinor, currency: row.currency });
      else ignored++;
      continue;
    }
    seen.add(record.reference);
    if (row.status === "failed") {
      if (record.state === "paid")
        issues.push({ kind: "recorded_not_paid", reference: row.reference, line: row.line, amountMinor: record.amountMinor, currency: record.currency });
      else matched++;
      continue;
    }
    if (row.currency !== record.currency) {
      issues.push({ kind: "currency_mismatch", reference: row.reference, line: row.line, providerCurrency: row.currency, jmsCurrency: record.currency });
      continue;
    }
    if (row.amountMinor !== record.amountMinor) {
      issues.push({ kind: "amount_mismatch", reference: row.reference, line: row.line, providerMinor: row.amountMinor, jmsMinor: record.amountMinor, currency: row.currency });
      continue;
    }
    if (record.state !== "paid") {
      issues.push({ kind: "paid_not_recorded", reference: row.reference, line: row.line, amountMinor: row.amountMinor, currency: row.currency });
      continue;
    }
    matched++;
  }

  for (const record of jms) {
    if (record.state === "paid") add(record.currency, "jmsMinor", record.amountMinor);
    if (record.state === "paid" && !seen.has(record.reference))
      issues.push({ kind: "missing_in_export", reference: record.reference, amountMinor: record.amountMinor, currency: record.currency });
  }

  return { rows: exportRows.length, matched, ignored, issues, totals };
}

/** The date span an export covers, from its date column; null when it has none. */
export function exportPeriod(rows: ExportRow[]): { from: string; to: string } | null {
  const times = rows.map((r) => (r.date ? Date.parse(r.date) : NaN)).filter((t) => Number.isFinite(t));
  if (!times.length) return null;
  return { from: new Date(Math.min(...times)).toISOString(), to: new Date(Math.max(...times)).toISOString() };
}

export const ISSUE_LABEL: Record<ReconcileIssue["kind"], string> = {
  amount_mismatch: "Amount differs",
  currency_mismatch: "Currency differs",
  paid_not_recorded: "Paid at provider, not confirmed in JMS",
  recorded_not_paid: "Confirmed in JMS, failed at provider",
  missing_in_jms: "Paid at provider, no JMS record",
  missing_in_export: "Paid in JMS, missing from export",
};
