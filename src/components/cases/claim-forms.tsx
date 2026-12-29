"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2, Paperclip, X } from "lucide-react";
import { CLAIM_BUCKET, CLAIM_KINDS } from "@/lib/support/cases";
import { confirmClaimEvidence, createCustomerClaim, startClaimEvidenceUpload } from "@/server/actions/customer-cases";
import { ACCEPTED_FILES, prepareFile, uploadSigned } from "./upload";
import { SelectField } from "@/components/ui/form-fields";

const control =
  "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15";

/** Uploads files to a claim one by one; returns how many failed. */
async function uploadAll(claimId: string, files: File[], onProgress: (done: number) => void) {
  let failed = 0;
  for (const [i, file] of files.entries()) {
    const prepared = await prepareFile(file);
    if (!prepared) {
      failed++;
      continue;
    }
    const start = await startClaimEvidenceUpload({ claimId, contentType: prepared.contentType, size: prepared.blob.size });
    if (!start.ok || !(await uploadSigned(CLAIM_BUCKET, start.path, start.token, prepared.blob, prepared.contentType))) {
      failed++;
      continue;
    }
    const done = await confirmClaimEvidence({ claimId, path: start.path, contentType: prepared.contentType, size: prepared.blob.size });
    if (!done.ok) failed++;
    onProgress(i + 1);
  }
  return failed;
}

function FilePicker({ files, onChange, max }: { files: File[]; onChange: (f: File[]) => void; max: number }) {
  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center text-sm hover:border-blue-500 hover:bg-blue-50/40 focus-within:border-blue-500 dark:hover:bg-blue-950/30">
        <FileUp className="size-6 text-blue-700 dark:text-highlight" aria-hidden />
        <span className="font-semibold">Add photos or documents</span>
        <span className="text-xs text-muted-foreground">Photos of the damage and packaging, receipts or invoices. JPEG, PNG, WebP or PDF, up to 10 MB each.</span>
        <input
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          className="sr-only"
          onChange={(e) => {
            onChange([...files, ...Array.from(e.target.files ?? [])].slice(0, max));
            e.target.value = "";
          }}
        />
      </label>
      {files.length ? (
        <ul className="mt-3 space-y-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
              <Paperclip className="size-4 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-xs text-muted-foreground">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="rounded p-1 hover:bg-background">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export type ClaimableShipment = { id: string; trackingId: string; route: string; status: string; currency: string | null };

export function ClaimForm({ shipments, basePath, preselect }: { shipments: ClaimableShipment[]; basePath: string; preselect?: string }) {
  const router = useRouter();
  const [shipmentId, setShipmentId] = React.useState(preselect && shipments.some((s) => s.id === preselect) ? preselect : "");
  const [kind, setKind] = React.useState<(typeof CLAIM_KINDS)[number]["value"]>("damaged");
  const [description, setDescription] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const shipment = shipments.find((s) => s.id === shipmentId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const n = amount ? Number(amount.replace(/,/g, "")) : 0;
    if (!Number.isFinite(n) || n < 0) return setError("Enter the amount as a number, e.g. 25000.");
    setBusy("Filing your claim…");
    const r = await createCustomerClaim({ shipmentId, kind, description, claimedAmountMinor: Math.round(n * 100) });
    if (!r.ok) {
      setBusy(null);
      return setError(r.message);
    }
    if (files.length) {
      const failed = await uploadAll(r.id, files, (done) => setBusy(`Uploading evidence ${done} of ${files.length}…`));
      if (failed) router.push(`${basePath}/claims/${r.id}?upload=failed`);
      else router.push(`${basePath}/claims/${r.id}`);
    } else router.push(`${basePath}/claims/${r.id}`);
  }

  if (!shipments.length)
    return <p className="text-sm text-muted-foreground">You have no paid shipments to claim for yet.</p>;
  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm font-medium">
        Shipment
        <SelectField required value={shipmentId} onChange={(e) => setShipmentId(e.target.value)} className={control}>
          <option value="">Choose a shipment</option>
          {shipments.map((s) => (
            <option key={s.id} value={s.id}>
              {s.trackingId} · {s.route}
            </option>
          ))}
        </SelectField>
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What happened?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {CLAIM_KINDS.map((k) => (
            <label key={k.value} className={`cursor-pointer rounded-2xl border p-4 text-sm ${kind === k.value ? "border-blue-700 bg-blue-50 ring-2 ring-blue-500/20 dark:bg-blue-950/40" : ""}`}>
              <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
              <span className="block font-semibold">{k.label}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{k.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium">
        Describe the problem
        <textarea
          required
          minLength={20}
          maxLength={5000}
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What was in the parcel, what condition it arrived in, and when you noticed."
          className="mt-1 w-full rounded-xl border bg-background p-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15"
        />
      </label>
      <label className="block text-sm font-medium">
        Amount you’re claiming{shipment?.currency ? ` (${shipment.currency})` : ""}
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={control} />
        <span className="mt-1 block text-xs font-normal text-muted-foreground">
          Usually the declared value of the affected items. JMS decides the payout under the claims policy.
        </span>
      </label>
      <FilePicker files={files} onChange={setFiles} max={10} />
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <button disabled={Boolean(busy)} className="inline-flex h-12 items-center gap-2 rounded-xl bg-blue-700 px-6 text-sm font-bold text-white disabled:opacity-60">
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {busy ?? "File claim"}
      </button>
    </form>
  );
}

export function AddEvidence({ claimId, remaining }: { claimId: string; remaining: number }) {
  const router = useRouter();
  const [files, setFiles] = React.useState<File[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState("");
  if (remaining <= 0) return <p className="text-sm text-muted-foreground">This claim already has the maximum number of files.</p>;
  return (
    <div className="space-y-3">
      <FilePicker files={files} onChange={setFiles} max={remaining} />
      {files.length ? (
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={async () => {
            setMessage("");
            const failed = await uploadAll(claimId, files, (d) => setBusy(`Uploading ${d} of ${files.length}…`));
            setBusy(null);
            setFiles([]);
            setMessage(failed ? `${failed} file(s) could not be uploaded. Try again.` : "Evidence added.");
            router.refresh();
          }}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {busy ?? `Upload ${files.length} file${files.length === 1 ? "" : "s"}`}
        </button>
      ) : null}
      {message ? <p role="status" className="text-sm">{message}</p> : null}
    </div>
  );
}
