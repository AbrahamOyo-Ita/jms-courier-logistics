"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";

import { uploadTransportDocument } from "@/server/actions/transport-ops";
import { DateField, SelectField } from "@/components/ui/form-fields";

/** Upload one licence, permit or insurance document with its number and expiry. */
export function DocumentUpload({
  subjectType,
  subjectId,
  kinds,
}: {
  subjectType: "operator" | "vehicle" | "driver" | "route";
  subjectId: string;
  kinds: { kind: string; label: string; expires: boolean }[];
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [kind, setKind] = React.useState(kinds[0]?.kind ?? "");
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const expires = kinds.find((k) => k.kind === kind)?.expires ?? true;
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        data.set("subjectType", subjectType);
        data.set("subjectId", subjectId);
        start(async () => {
          const r = await uploadTransportDocument(data);
          setMsg({ ok: r.ok, text: r.message ?? "" });
          if (r.ok) {
            form.reset();
            router.refresh();
          }
        });
      }}
    >
      <label className="block text-sm font-medium">
        Document
        <SelectField
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm"
        >
          {kinds.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.label}
            </option>
          ))}
        </SelectField>
      </label>
      <label className="block text-sm font-medium">
        Document number
        <input name="number" maxLength={80} className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm" />
      </label>
      {expires ? (
        <label className="block text-sm font-medium">
          Expiry date
          <DateField
            name="expiresOn"
            required
            className="mt-1"
          />
        </label>
      ) : null}
      <label className="block text-sm font-medium">
        File (photo or PDF, up to 10 MB)
        <input
          name="file"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp,application/pdf"
          capture="environment"
          className="mt-1 block w-full text-sm file:mr-3 file:h-10 file:rounded-xl file:border-0 file:bg-slate-100 file:px-4 file:font-semibold"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button
          disabled={pending}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Upload className="size-4" aria-hidden />
          )}{" "}
          Upload
        </button>
        {msg ? (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>
            {msg.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
