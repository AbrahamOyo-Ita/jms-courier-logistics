"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { DateField, DateTimeField, SelectField } from "@/components/ui/form-fields";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { NumberInput } from "@/components/ui/number-input";

/**
 * Generic form for a server action that takes one object and returns { ok, message }.
 * Field values are converted before sending: "money" fields are major units typed by
 * the user and sent as integer minor units (A5 rule 6), "percent" fields are sent as
 * basis points, checkboxes as booleans and checkbox groups as arrays.
 */
export type FieldSpec = {
  name: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "money"
    | "percent"
    | "select"
    | "date"
    | "datetime-local"
    | "checkbox"
    | "checks"
    | "tel"
    | "email";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  hint?: string;
  defaultValue?: string | number | boolean | string[];
  min?: number;
  max?: number;
  wide?: boolean;
};

type ActionResult = { ok: boolean; message?: string; url?: string; next?: string };

export function ActionForm({
  action,
  fields = [],
  hidden = {},
  submitLabel,
  tone = "primary",
  confirm,
  className = "",
  resetOnSuccess = false,
}: {
  action: (input: Record<string, unknown>) => Promise<ActionResult>;
  fields?: FieldSpec[];
  hidden?: Record<string, unknown>;
  submitLabel: string;
  tone?: "primary" | "danger" | "secondary" | "gold";
  confirm?: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [result, setResult] = React.useState<ActionResult | null>(null);
  const id = React.useId();

  function collect(form: HTMLFormElement): Record<string, unknown> {
    const data = new FormData(form);
    const out: Record<string, unknown> = { ...hidden };
    for (const f of fields) {
      if (f.type === "checkbox") out[f.name] = data.get(f.name) === "on";
      else if (f.type === "checks") out[f.name] = data.getAll(f.name).map(String);
      else {
        const raw = String(data.get(f.name) ?? "").trim();
        if (raw === "") continue;
        if (f.type === "money") out[f.name] = Math.round(Number(raw.replace(/,/g, "")) * 100);
        else if (f.type === "percent") out[f.name] = Math.round(Number(raw) * 100);
        else if (f.type === "number") out[f.name] = Number(raw);
        else out[f.name] = raw;
      }
    }
    return out;
  }

  const toneClass = {
    primary: "bg-blue-700 text-white",
    danger: "bg-red-700 text-white",
    secondary: "border bg-background",
    gold: "bg-gold-500 text-navy-950",
  }[tone];

  return (
    <form
      className={`space-y-3 ${className}`}
      onSubmit={async (e) => {
        e.preventDefault();
        // currentTarget is cleared once the handler yields, so keep the form first.
        const form = e.currentTarget;
        if (confirm && !(await confirmDialog({ title: confirm, confirmLabel: submitLabel, danger: tone === "danger" })))
          return;
        const input = collect(form);
        start(async () => {
          const r = await action(input);
          setResult(r);
          if (r.ok && r.url) return window.location.assign(r.url);
          if (r.ok && r.next) return router.push(r.next);
          if (r.ok) {
            if (resetOnSuccess) form.reset();
            router.refresh();
          }
        });
      }}
    >
      {fields.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((f) => (
            <Field key={f.name} f={f} id={`${id}-${f.name}`} />
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold disabled:opacity-60 ${toneClass}`}
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {submitLabel}
        </button>
        {result?.message ? (
          <p
            role={result.ok ? "status" : "alert"}
            className={`text-sm ${result.ok ? "text-green-700" : "text-red-700"}`}
          >
            {result.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

const inputClass = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";

function Field({ f, id }: { f: FieldSpec; id: string }) {
  const span = f.wide || f.type === "textarea" || f.type === "checks" ? "sm:col-span-2" : "";
  if (f.type === "checkbox")
    return (
      <label className={`flex items-start gap-2 text-sm ${span}`}>
        <input type="checkbox" name={f.name} defaultChecked={Boolean(f.defaultValue)} className="mt-0.5 size-4" />
        <span>
          {f.label}
          {f.hint ? <span className="block text-xs text-muted-foreground">{f.hint}</span> : null}
        </span>
      </label>
    );
  if (f.type === "checks")
    return (
      <fieldset className={span}>
        <legend className="text-sm font-medium">{f.label}</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {f.options?.map((o) => (
            <label key={o.value} className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
              <input
                type="checkbox"
                name={f.name}
                value={o.value}
                defaultChecked={Array.isArray(f.defaultValue) && f.defaultValue.includes(o.value)}
                className="size-4"
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
    );
  const DateInput = f.type === "date" ? DateField : DateTimeField;
  return (
    <label htmlFor={id} className={`block text-sm font-medium ${span}`}>
      {f.label}
      {f.type === "textarea" ? (
        <textarea
          id={id}
          name={f.name}
          required={f.required}
          placeholder={f.placeholder}
          defaultValue={f.defaultValue as string | undefined}
          rows={3}
          className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
        />
      ) : f.type === "select" ? (
        <SelectField
          id={id}
          name={f.name}
          required={f.required}
          defaultValue={f.defaultValue as string | undefined}
          className={inputClass}
        >
          {!f.required || f.defaultValue === undefined ? <option value="">Choose…</option> : null}
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectField>
      ) : f.type === "date" || f.type === "datetime-local" ? (
        <DateInput
          id={id}
          name={f.name}
          required={f.required}
          defaultValue={f.defaultValue as string | undefined}
          className="mt-1"
        />
      ) : f.type === "number" ? (
        <NumberInput
          id={id}
          name={f.name}
          inputMode="decimal"
          required={f.required}
          placeholder={f.placeholder}
          min={f.min}
          max={f.max}
          defaultValue={f.defaultValue as string | number | undefined}
          className={inputClass}
        />
      ) : (
        <input
          id={id}
          name={f.name}
          type={f.type === "money" || f.type === "percent" ? "text" : (f.type ?? "text")}
          inputMode={f.type === "money" || f.type === "percent" ? "decimal" : undefined}
          required={f.required}
          placeholder={f.placeholder}
          min={f.min}
          max={f.max}
          defaultValue={f.defaultValue as string | number | undefined}
          className={`${inputClass} ${f.type === "money" || f.type === "percent" ? "font-mono" : ""}`}
        />
      )}
      {f.hint ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{f.hint}</span> : null}
    </label>
  );
}
