"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { cn } from "@/lib/utils";
import { formatKg } from "@/lib/pricing/engine";
import { chargeableWeight, type DivisorGroup } from "@/lib/services/volumetric";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useWords } from "@/components/marketing/words";

const measure = (label: string, max: number) =>
  z.coerce
    .number({ message: `Enter the ${label}` })
    .positive(`Enter a ${label} above 0`)
    .max(max, `Keep the ${label} at ${max} or less`);

const schema = z.object({
  actualKg: measure("weight", 1000),
  lengthCm: measure("length", 300),
  widthCm: measure("width", 300),
  heightCm: measure("height", 300),
});
type FormIn = z.input<typeof schema>;

const FIELDS: { name: keyof FormIn; label: string; unit: string }[] = [
  { name: "actualKg", label: "Actual weight", unit: "kg" },
  { name: "lengthCm", label: "Length", unit: "cm" },
  { name: "widthCm", label: "Width", unit: "cm" },
  { name: "heightCm", label: "Height", unit: "cm" },
];

/**
 * Live chargeable-weight calculator (/pricing). Uses the engine's own rounding and the
 * real volumetric divisors from TIER_META, grouped by divisor.
 */
export function VolumetricCalculator({ groups }: { groups: DivisorGroup[] }) {
  const t = useWords();
  const form = useForm<FormIn>({
    mode: "onChange",
    defaultValues: { actualKg: "3", lengthCm: "50", widthCm: "40", heightCm: "30" },
  });
  const values = useWatch({ control: form.control });
  const parsed = schema.safeParse(values);
  const errors: Record<string, string | undefined> = parsed.success
    ? {}
    : Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded-3xl border border-slate-900/15 bg-white p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:p-8">
      <form
        noValidate
        aria-label="Volumetric weight calculator"
        className="grid grid-cols-2 content-start gap-4"
        onSubmit={(e) => e.preventDefault()}
      >
        {FIELDS.map((f) => (
          <Field key={f.name} label={`${f.label} (${f.unit})`} error={errors[f.name]} required>
            {(p) => <Input {...p} type="number" inputMode="decimal" min={0} step="any" {...form.register(f.name)} />}
          </Field>
        ))}
      </form>
      <div aria-live="polite" className="flex flex-col gap-4">
        {parsed.success ? (
          groups.map((g) => {
            const r = chargeableWeight({ ...parsed.data, divisor: g.divisor });
            return (
              <div key={g.divisor} className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-5">
                <p className="text-sm font-semibold text-slate-900">
                  {g.labels.join(", ")}{" "}
                  <span className="font-normal text-slate-600">(divisor {g.divisor.toLocaleString("en-NG")})</span>
                </p>
                <dl className="grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-slate-600">{t("Actual")}</dt>
                    <dd className="font-mono text-slate-900">{formatKg(r.actualGrams)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">{t("Volumetric")}</dt>
                    <dd className="font-mono text-slate-900">{formatKg(r.volumetricGrams)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">{t("Chargeable")}</dt>
                    <dd className={cn("font-mono font-semibold text-blue-700")}>{formatKg(r.chargeableGrams)}</dd>
                  </div>
                </dl>
                <p className="text-sm text-slate-600">
                  {r.basis === "volumetric"
                    ? t("Charged on volumetric weight: the box is large for what it weighs.")
                    : t("Charged on actual weight: the parcel is heavy for its size.")}
                </p>
              </div>
            );
          })
        ) : (
          <p className="rounded-2xl bg-slate-50 p-5 text-slate-600">
            {t("Enter the weight and all three measurements to see the chargeable weight.")}
          </p>
        )}
      </div>
    </div>
  );
}
