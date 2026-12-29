"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { KYC_BUCKET } from "@/lib/applications/kyc";
import { ID_TYPES } from "@/lib/customs/compliance";
import { startIdentityUpload, submitIdentityCheck } from "@/server/actions/customer-cases";
import { ACCEPTED_FILES, prepareFile, uploadSigned } from "./upload";
import { DateField, SelectField } from "@/components/ui/form-fields";
import { todayIso } from "@/lib/dates/calendar";

const control =
  "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15";

function UploadField({ kind, label, hint, path, onUploaded }: { kind: "document" | "selfie"; label: string; hint: string; path: string; onUploaded: (p: string) => void }) {
  const [state, setState] = React.useState<"idle" | "busy" | "error">("idle");
  const [error, setError] = React.useState("");
  return (
    <div>
      <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed p-4 text-sm ${path ? "border-green-600 bg-green-50/60 dark:bg-green-950/30" : "hover:border-blue-500"}`}>
        {state === "busy" ? (
          <Loader2 className="size-5 animate-spin text-blue-700 dark:text-highlight" aria-hidden />
        ) : path ? (
          <CheckCircle2 className="size-5 text-green-700" aria-hidden />
        ) : kind === "selfie" ? (
          <Camera className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
        ) : (
          <FileUp className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
        )}
        <span>
          <span className="block font-semibold">{path ? `${label}: uploaded` : label}</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </span>
        <input
          type="file"
          accept={kind === "selfie" ? "image/jpeg,image/png,image/webp" : ACCEPTED_FILES}
          capture={kind === "selfie" ? "user" : "environment"}
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setState("busy");
            setError("");
            const prepared = await prepareFile(file);
            if (!prepared) {
              setState("error");
              return setError("Use a JPEG, PNG, WebP or PDF under 10 MB.");
            }
            const start = await startIdentityUpload({ kind, contentType: prepared.contentType, size: prepared.blob.size });
            if (!start.ok || !(await uploadSigned(KYC_BUCKET, start.path, start.token, prepared.blob, prepared.contentType))) {
              setState("error");
              return setError(start.ok ? "The upload didn't finish. Try again." : start.message);
            }
            setState("idle");
            onUploaded(start.path);
          }}
        />
      </label>
      {error ? <p role="alert" className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

export function IdentityForm({ next }: { next?: string }) {
  const router = useRouter();
  const [form, setForm] = React.useState({ fullName: "", dateOfBirth: "", idType: "nin", idNumber: "" });
  const [documentPath, setDocumentPath] = React.useState("");
  const [selfiePath, setSelfiePath] = React.useState("");
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState("");
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const r = await submitIdentityCheck({ ...form, documentPath, selfiePath: selfiePath || undefined });
          if (!r.ok) return setError(r.message);
          router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/app/identity");
          router.refresh();
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium sm:col-span-2">
          Full name (as on your ID)
          <input required autoComplete="name" value={form.fullName} onChange={set("fullName")} className={control} />
        </label>
        <label className="text-sm font-medium">
          Date of birth
          <DateField required value={form.dateOfBirth} onChange={set("dateOfBirth")} max={todayIso()} className="mt-1" />
        </label>
        <label className="text-sm font-medium">
          ID type
          <SelectField value={form.idType} onChange={set("idType")} className={control}>
            {ID_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </SelectField>
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          ID number
          <input required value={form.idNumber} onChange={set("idNumber")} autoComplete="off" className={`${control} font-mono`} />
          <span className="mt-1 block text-xs font-normal text-muted-foreground">We keep only the last four characters on file; the photo of your ID is stored privately.</span>
        </label>
      </div>
      <UploadField kind="document" label="Photo or scan of your ID" hint="All four corners visible, no glare." path={documentPath} onUploaded={setDocumentPath} />
      <UploadField kind="selfie" label="Selfie (optional, speeds up review)" hint="Your face, clearly lit, no sunglasses." path={selfiePath} onUploaded={setSelfiePath} />
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <button disabled={pending || !documentPath} className="inline-flex h-12 items-center gap-2 rounded-xl bg-blue-700 px-6 text-sm font-bold text-white disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Submit for review
      </button>
    </form>
  );
}
