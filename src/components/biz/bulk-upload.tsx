"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, CreditCard, Download, FileSpreadsheet, Landmark, Loader2, Upload, Wallet } from "lucide-react";
import {
  applyMapping,
  autoMap,
  BULK_COLUMNS,
  MAX_BULK_ROWS,
  parseCsvText,
  templateCsv,
  validateBulkRow,
  type BulkColumnKey,
  type BulkRow,
  type DefaultSender,
} from "@/lib/bulk/template";
import { formatMoney } from "@/lib/pricing/engine";
import { payBulkRows, priceBulkRows, type RowPrice } from "@/server/actions/biz-bulk";
import { DutiesNotice } from "@/components/booking/duties-notice";
import { SelectField } from "@/components/ui/form-fields";

export type SenderOption = DefaultSender & { id: string; label: string };
type Balances = { balanceMinor: number; creditLimitMinor: number; creditAvailableMinor: number };
type Stage = "upload" | "map" | "review";

const COLUMN = new Map(BULK_COLUMNS.map((c) => [c.key, c]));

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadXlsxTemplate() {
  const { default: writeXlsxFile } = await import("write-excel-file");
  await writeXlsxFile(
    [
      BULK_COLUMNS.map((c) => ({ value: c.header, fontWeight: "bold" as const })),
      BULK_COLUMNS.map((c) => ({ value: c.example, type: String })),
    ],
    { fileName: "jms-bulk-template.xlsx", columns: BULK_COLUMNS.map(() => ({ width: 22 })) },
  );
}

async function readFile(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { default: readXlsxFile } = await import("read-excel-file");
    const rows = await readXlsxFile(file);
    return rows.map((r) => r.map((c) => (c === null || c === undefined ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c))));
  }
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") return parseCsvText(await file.text());
  throw new Error("Upload a .csv or .xlsx file.");
}

export function BulkUpload({
  senders,
  canPayFromAccount,
  balances,
  currency,
}: {
  senders: SenderOption[];
  canPayFromAccount: boolean;
  balances: Balances | null;
  currency: "NGN" | "GHS";
}) {
  const router = useRouter();
  const [stage, setStage] = React.useState<Stage>("upload");
  const [fileName, setFileName] = React.useState("");
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [cells, setCells] = React.useState<string[][]>([]);
  const [mapping, setMapping] = React.useState<(BulkColumnKey | null)[]>([]);
  const [rows, setRows] = React.useState<BulkRow[]>([]);
  const [senderId, setSenderId] = React.useState<string>(senders[0]?.id ?? "");
  const [prices, setPrices] = React.useState<RowPrice[] | null>(null);
  const [totals, setTotals] = React.useState<{ currency: "NGN" | "GHS"; amountMinor: number; rows: number }[]>([]);
  const [liveBalances, setLiveBalances] = React.useState<Balances | null>(balances);
  const [method, setMethod] = React.useState<"card" | "wallet" | "credit">("card");
  const [dutiesAccepted, setDutiesAccepted] = React.useState(false);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = React.useTransition();
  const sender = senders.find((s) => s.id === senderId) ?? null;

  const errors = React.useMemo(() => rows.map((r) => validateBulkRow(r, sender)), [rows, sender]);
  const invalidCount = errors.filter((e) => Object.keys(e).length).length;
  const priceProblems = prices?.filter((p) => !p.ok).length ?? 0;
  const ready = rows.length > 0 && invalidCount === 0 && prices !== null && priceProblems === 0 && totals.length === 1;
  const total = totals[0];

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    if (file.size > 5_000_000) return setMessage({ ok: false, text: "The file is larger than 5 MB. Split it into smaller files." });
    try {
      const all = (await readFile(file)).filter((r) => r.some((c) => String(c).trim()));
      if (all.length < 2) return setMessage({ ok: false, text: "The file needs a header row and at least one order." });
      if (all.length - 1 > MAX_BULK_ROWS)
        return setMessage({ ok: false, text: `Up to ${MAX_BULK_ROWS} orders per file. This one has ${all.length - 1}.` });
      const [head, ...body] = all;
      setFileName(file.name);
      setHeaders(head!);
      setCells(body);
      setMapping(autoMap(head!));
      setStage("map");
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message || "The file could not be read." });
    }
  }

  const mapped = new Set(mapping.filter(Boolean));
  const missingRequired = BULK_COLUMNS.filter(
    (c) => c.required && !mapped.has(c.key) && !(sender && c.key.startsWith("sender_")),
  );

  function confirmMapping() {
    setRows(applyMapping(headers, mapping, cells));
    setPrices(null);
    setStage("review");
  }

  const international = Boolean(prices?.some((p) => p.ok && p.international));

  function editCell(index: number, key: BulkColumnKey, value: string) {
    setRows((rs) => rs.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
    setPrices(null);
  }

  function priceAll() {
    setMessage(null);
    start(async () => {
      const r = await priceBulkRows({ rows, senderAddressId: sender?.id ?? null });
      if (!r.ok) return setMessage({ ok: false, text: r.message });
      setPrices(r.prices);
      setTotals(r.totals);
      setLiveBalances(r.balances);
      const bad = r.prices.filter((p) => !p.ok).length;
      setMessage(
        bad
          ? { ok: false, text: `${bad} ${bad === 1 ? "row" : "rows"} cannot be booked. Fix or remove them, then price again.` }
          : r.totals.length > 1
            ? { ok: false, text: "This file mixes NGN and GHS shipments. Upload one currency per file." }
            : { ok: true, text: "Every row is priced. Choose how to pay." },
      );
    });
  }

  function pay() {
    setMessage(null);
    start(async () => {
      const r = await payBulkRows({ rows, senderAddressId: sender?.id ?? null, method, fileName, dutiesAccepted });
      if (!r.ok) return setMessage({ ok: false, text: r.message });
      if (r.url) window.location.assign(r.url);
      else router.push(`/biz/bulk/${r.batchId}`);
    });
  }

  function removeRow(index: number) {
    setRows((rs) => rs.filter((_, i) => i !== index));
    setPrices(null);
  }

  return (
    <div className="space-y-5">
      <ol className="flex flex-wrap gap-2 text-sm font-semibold" aria-label="Steps">
        {(["upload", "map", "review"] as Stage[]).map((s, i) => (
          <li
            key={s}
            aria-current={stage === s ? "step" : undefined}
            className={`rounded-full px-4 py-2 ${stage === s ? "bg-blue-700 text-white" : "border bg-card text-muted-foreground"}`}
          >
            {i + 1}. {s === "upload" ? "Upload" : s === "map" ? "Match columns" : "Review, price and pay"}
          </li>
        ))}
      </ol>

      {stage === "upload" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void onFile(e.dataTransfer.files[0]);
            }}
            className="flex min-h-64 cursor-pointer flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-dashed border-blue-500/40 bg-card p-8 text-center transition hover:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-blue-50 text-blue-700">
              <Upload className="size-6" aria-hidden />
            </span>
            <span className="font-display text-lg font-bold">Drop your CSV or Excel file here</span>
            <span className="text-sm text-muted-foreground">or click to choose · up to {MAX_BULK_ROWS} orders · .csv or .xlsx</span>
            <input
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </label>
          <div className="space-y-4">
            <div className="rounded-[24px] border bg-card p-5">
              <h3 className="font-display font-bold">1. Get the template</h3>
              <p className="mt-1 text-sm text-muted-foreground">One row per order. Your own column names also work; you match them next.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadBlob("jms-bulk-template.csv", new Blob([templateCsv()], { type: "text/csv" }))}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold hover:bg-slate-50"
                >
                  <Download className="size-4" aria-hidden /> CSV template
                </button>
                <button
                  type="button"
                  onClick={() => void downloadXlsxTemplate()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold hover:bg-slate-50"
                >
                  <FileSpreadsheet className="size-4" aria-hidden /> Excel template
                </button>
              </div>
            </div>
            <div className="rounded-[24px] border bg-card p-5">
              <label className="block">
                <span className="font-display font-bold">2. Default pickup address</span>
                <span className="mt-1 block text-sm text-muted-foreground">Used for rows with no sender. Manage these in the address book.</span>
                <SelectField
                  value={senderId}
                  onChange={(e) => setSenderId(e.target.value)}
                  className="mt-3 h-11 w-full rounded-xl border bg-background px-3 text-sm"
                >
                  <option value="">None: every row has its own sender</option>
                  {senders.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} · {s.line1}, {s.city}
                    </option>
                  ))}
                </SelectField>
              </label>
            </div>
          </div>
        </div>
      )}

      {stage === "map" && (
        <div className="rounded-[24px] border bg-card p-5 sm:p-6">
          <h3 className="font-display text-lg font-bold">Match your columns</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {fileName} · {cells.length} orders. We matched what we could; check the rest.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {headers.map((h, i) => (
              <label key={`${h}-${i}`} className="rounded-2xl border p-3 text-sm">
                <span className="block truncate font-semibold" title={h}>
                  {h || `Column ${i + 1}`}
                </span>
                <span className="block truncate text-xs text-muted-foreground">e.g. {cells[0]?.[i] || "—"}</span>
                <SelectField
                  value={mapping[i] ?? ""}
                  onChange={(e) =>
                    setMapping((m) => m.map((v, j) => (j === i ? ((e.target.value || null) as BulkColumnKey | null) : v === e.target.value ? null : v)))
                  }
                  className="mt-2 h-10 w-full rounded-xl border bg-background px-2"
                >
                  <option value="">Ignore this column</option>
                  {BULK_COLUMNS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.header}
                      {c.required ? " *" : ""}
                    </option>
                  ))}
                </SelectField>
              </label>
            ))}
          </div>
          {missingRequired.length ? (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              Not matched yet: {missingRequired.map((c) => c.header).join(", ")}. You can still continue and fill them in row by row.
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setStage("upload")} className="h-11 rounded-xl border px-5 text-sm font-semibold">
              Choose another file
            </button>
            <button type="button" onClick={confirmMapping} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white">
              Continue to review
            </button>
          </div>
        </div>
      )}

      {stage === "review" && (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-[24px] border bg-card p-4">
            <span className="text-sm font-semibold">{rows.length} orders</span>
            <span className={`text-sm ${invalidCount ? "text-amber-800" : "text-green-700"}`}>
              {invalidCount ? `${invalidCount} need fixing` : "All rows valid"}
            </span>
            {prices && <span className="text-sm text-muted-foreground">{prices.filter((p) => p.ok).length} priced</span>}
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" onClick={() => setStage("map")} className="h-10 rounded-xl border px-4 text-sm font-semibold">
                Back to columns
              </button>
              <button
                type="button"
                onClick={priceAll}
                disabled={pending || invalidCount > 0 || rows.length === 0}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                {pending && !prices ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Price all rows
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-[24px] border bg-card">
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Parcel</th>
                    <th className="px-4 py-3">Contents</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r, i) => {
                    const e = errors[i]!;
                    const keys = Object.keys(e) as BulkColumnKey[];
                    const p = prices?.[i];
                    return (
                      <React.Fragment key={i}>
                        <tr className={keys.length || (p && !p.ok) ? "bg-amber-50/60" : ""}>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{i + 1}</td>
                          <td className="px-4 py-3 font-mono text-xs">{r.reference || "—"}</td>
                          <td className="px-4 py-3">
                            {r.origin_city || "?"} → {r.destination_city || "?"}
                            <span className="block text-xs text-muted-foreground">{r.service_tier || "no tier"}</span>
                          </td>
                          <td className="px-4 py-3">
                            {r.recipient_name || "—"}
                            <span className="block text-xs text-muted-foreground">{r.recipient_city}</span>
                          </td>
                          <td className="px-4 py-3 tabular-nums">
                            {r.weight_kg || "?"} kg
                            <span className="block text-xs text-muted-foreground">
                              {r.length_cm || "?"}×{r.width_cm || "?"}×{r.height_cm || "?"} cm
                            </span>
                          </td>
                          <td className="max-w-48 truncate px-4 py-3" title={r.item_description}>
                            {r.item_description || "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {p?.ok ? (
                              <span className="font-mono font-semibold">{formatMoney(p.amountMinor, p.currency)}</span>
                            ) : p ? (
                              <span className="text-xs font-semibold text-red-700">{p.message}</span>
                            ) : keys.length ? (
                              <span className="text-xs font-semibold text-amber-800">Fix below</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">Not priced</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => removeRow(i)}
                              className="rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-slate-100"
                              aria-label={`Remove row ${i + 1}`}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                        {keys.length ? (
                          <tr className="bg-amber-50/60">
                            <td />
                            <td colSpan={7} className="px-4 pb-4">
                              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {keys.map((k) => (
                                  <label key={k} className="text-xs font-semibold">
                                    {COLUMN.get(k)?.header}
                                    <input
                                      value={r[k] ?? ""}
                                      onChange={(ev) => editCell(i, k, ev.target.value)}
                                      aria-invalid
                                      aria-describedby={`err-${i}-${k}`}
                                      placeholder={COLUMN.get(k)?.example}
                                      className="mt-1 h-9 w-full rounded-lg border border-amber-400 bg-white px-2 text-sm font-normal"
                                    />
                                    <span id={`err-${i}-${k}`} className="mt-0.5 block font-normal text-red-700">
                                      {e[k]}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {ready && total ? (
            <div className="rounded-[24px] border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">Total for {total.rows} shipments</p>
                  <p className="font-display text-3xl font-bold tabular-nums">{formatMoney(total.amountMinor, total.currency)}</p>
                </div>
                <p className="max-w-md text-sm text-muted-foreground">
                  One payment books every row. Prices are locked for 30 minutes and labels are ready as soon as payment is confirmed.
                </p>
              </div>
              <fieldset className="mt-5 grid gap-3 sm:grid-cols-3">
                <legend className="sr-only">Payment method</legend>
                {(
                  [
                    { id: "card", icon: CreditCard, label: "Card or bank", note: total.currency === "NGN" ? "Paystack checkout" : "Flutterwave checkout", disabled: false },
                    {
                      id: "wallet",
                      icon: Wallet,
                      label: "Business wallet",
                      note: liveBalances ? `Balance ${formatMoney(liveBalances.balanceMinor, currency)}` : "Needs billing access",
                      disabled: !canPayFromAccount || !liveBalances || liveBalances.balanceMinor < total.amountMinor,
                    },
                    {
                      id: "credit",
                      icon: Landmark,
                      label: "Credit line",
                      note:
                        liveBalances && liveBalances.creditLimitMinor > 0
                          ? `Available ${formatMoney(liveBalances.creditAvailableMinor, currency)}`
                          : "Not set up for your account",
                      disabled: !canPayFromAccount || !liveBalances || liveBalances.creditAvailableMinor < total.amountMinor,
                    },
                  ] as const
                ).map((m) => (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${method === m.id ? "border-blue-600 ring-2 ring-blue-500/30" : ""} ${m.disabled ? "cursor-not-allowed opacity-50" : ""}`}
                  >
                    <input
                      type="radio"
                      name="method"
                      value={m.id}
                      checked={method === m.id}
                      disabled={m.disabled}
                      onChange={() => setMethod(m.id)}
                      className="mt-1"
                    />
                    <span>
                      <span className="flex items-center gap-2 font-semibold">
                        <m.icon className="size-4" aria-hidden /> {m.label}
                      </span>
                      <span className="text-xs text-muted-foreground">{m.note}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {international ? (
                <div className="mt-5">
                  <DutiesNotice payer={null} accepted={dutiesAccepted} onAcceptedChange={setDutiesAccepted} />
                </div>
              ) : null}
              <button
                type="button"
                onClick={pay}
                disabled={pending || (international && !dutiesAccepted)}
                className="mt-5 inline-flex h-12 items-center gap-2 rounded-xl bg-blue-700 px-6 text-sm font-bold text-white disabled:opacity-50"
              >
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
                {method === "card" ? "Continue to payment" : `Pay ${formatMoney(total.amountMinor, total.currency)} and book`}
              </button>
            </div>
          ) : null}
        </>
      )}

      {message && (
        <p role={message.ok ? "status" : "alert"} className={`rounded-xl p-3 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
