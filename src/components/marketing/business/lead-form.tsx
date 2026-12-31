"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BarChart3, CheckCircle2, Info } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  businessLeadSchema,
  MONTHLY_VOLUME_LABELS,
  MONTHLY_VOLUMES,
  type BusinessLead,
  type BusinessLeadInput,
} from "@/lib/business/schema";
import { submitBusinessLead } from "@/server/actions/business";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useWords } from "@/components/marketing/words";

type Status = { tone: "ok" | "info" | "error"; text: string } | null;

const VOLUME_OPTIONS = MONTHLY_VOLUMES.map((v) => ({ value: v, label: MONTHLY_VOLUME_LABELS[v] }));

/** "Talk to sales" form. Validates with the same Zod schema as the server action. */
export function BusinessLeadForm() {
  const t = useWords();
  const [status, setStatus] = React.useState<Status>(null);
  const statusRef = React.useRef<HTMLDivElement>(null);
  const form = useForm<BusinessLeadInput, unknown, BusinessLead>({
    resolver: zodResolver(businessLeadSchema),
    defaultValues: { company: "", name: "", email: "", phone: "", lanes: "", message: "", website: "" },
  });
  const { register, handleSubmit, formState, setError, reset } = form;
  const err = (k: keyof BusinessLeadInput) => formState.errors[k]?.message;

  const onSubmit = handleSubmit(async (values) => {
    setStatus(null);
    const res = await submitBusinessLead(values);
    if (res.status === "ok") {
      reset();
      setStatus({ tone: "ok", text: res.message });
    } else if (res.status === "invalid") {
      for (const [key, msgs] of Object.entries(res.fieldErrors)) {
        if (msgs?.[0]) setError(key as keyof BusinessLeadInput, { message: msgs[0] });
      }
    } else {
      setStatus({ tone: res.status === "unavailable" ? "info" : "error", text: res.message });
    }
    requestAnimationFrame(() => statusRef.current?.focus());
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label="Talk to the JMS business team"
      className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-3xl border border-slate-900/15 bg-white p-6 shadow-soft md:grid-cols-2 md:p-8"
    >
      <Field label={t("Company name")} error={err("company")} required>
        {(p) => <Input {...p} {...register("company")} autoComplete="organization" />}
      </Field>
      <Field label={t("Your name")} error={err("name")} required>
        {(p) => <Input {...p} {...register("name")} autoComplete="name" />}
      </Field>
      <Field label={t("Work email")} error={err("email")} required>
        {(p) => <Input {...p} {...register("email")} type="email" inputMode="email" autoComplete="email" />}
      </Field>
      <Field label={t("Phone or WhatsApp")} hint={t("Optional. Include +233 for Ghana numbers.")} error={err("phone")}>
        {(p) => <Input {...p} {...register("phone")} type="tel" inputMode="tel" autoComplete="tel" />}
      </Field>
      <Field label={t("Monthly shipments")} error={err("monthlyVolume")} required className="md:col-span-2">
        {({ invalid: _invalid, ...p }) => (
          <Controller
            control={form.control}
            name="monthlyVolume"
            render={({ field }) => (
              <SelectBox
                {...p}
                name={field.name}
                value={field.value ?? ""}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                placeholder={t("Choose a range…")}
                icon={<BarChart3 />}
                options={VOLUME_OPTIONS}
              />
            )}
          />
        )}
      </Field>
      <Field
        label={t("Main routes")}
        hint={t("Optional. For example: Accra to Lagos, Lagos to Abuja.")}
        error={err("lanes")}
        className="md:col-span-2"
      >
        {(p) => <Input {...p} {...register("lanes")} />}
      </Field>
      <Field
        label={t("Anything else we should know?")}
        hint={t("Optional.")}
        error={err("message")}
        className="md:col-span-2"
      >
        {(p) => <Textarea {...p} {...register("message")} rows={4} />}
      </Field>
      {/* Honeypot: hidden from people and assistive tech. */}
      <input {...register("website")} tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div className="flex flex-col gap-4 md:col-span-2">
        <div
          ref={statusRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          className={cn(
            "outline-none",
            status &&
              "flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-blue-500",
            status?.tone === "ok" && "border-success/30 bg-success/10 text-[#0f6b32]",
            status?.tone === "info" && "border-blue-500/20 bg-accent text-slate-700",
            status?.tone === "error" && "border-danger/30 bg-danger/10 text-[#a51b1b]",
          )}
        >
          {status ? (
            <>
              {status.tone === "ok" ? (
                <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0" />
              ) : (
                <Info aria-hidden className="mt-0.5 size-5 shrink-0" />
              )}
              <p>{status.text}</p>
            </>
          ) : null}
        </div>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">{t("We only use these details to reply to you.")}</p>
          <Button type="submit" size="lg" arrow loading={formState.isSubmitting}>
            {t("Talk to sales")}
          </Button>
        </div>
      </div>
    </form>
  );
}
