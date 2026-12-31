"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { routeInterestSchema, type RouteInterestInput } from "@/lib/marketing/schemas";
import { registerRouteInterest } from "@/server/actions/marketing";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useWords } from "@/components/marketing/words";

type Out = z.output<typeof routeInterestSchema>;

/** "Request a route": stores interest in `route_interest` via the shared server action. */
export function RouteRequestForm() {
  const t = useWords();
  const [result, setResult] = React.useState<{ ok: boolean; text: string } | null>(null);
  const form = useForm<RouteInterestInput, unknown, Out>({
    resolver: zodResolver(routeInterestSchema),
    defaultValues: { originCity: "", destinationCity: "", email: "", company: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (data) => {
    setResult(null);
    const res = await registerRouteInterest(data);
    if (res.status === "invalid") {
      for (const [k, v] of Object.entries(res.fieldErrors)) {
        if (v?.[0]) form.setError(k as keyof RouteInterestInput, { message: v[0] });
      }
      return;
    }
    if (res.status === "ok") form.reset();
    setResult({ ok: res.status === "ok", text: res.message });
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label="Request a new route"
      className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-3xl border border-slate-900/15 bg-white p-6 md:grid-cols-2 md:p-8"
    >
      <Field label={t("Pickup city")} error={errors.originCity?.message} required>
        {(p) => (
          <Input {...p} {...form.register("originCity")} autoComplete="address-level2" placeholder={t("e.g. Owerri")} />
        )}
      </Field>
      <Field label={t("Destination city")} error={errors.destinationCity?.message} required>
        {(p) => <Input {...p} {...form.register("destinationCity")} placeholder={t("e.g. London")} />}
      </Field>
      <Field
        label={t("Email")}
        error={errors.email?.message}
        required
        hint={t("We only use it to tell you when this route opens.")}
        className="md:col-span-2"
      >
        {(p) => <Input {...p} {...form.register("email")} type="email" autoComplete="email" inputMode="email" />}
      </Field>
      <input
        {...form.register("company")}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
        defaultValue=""
      />
      <div className="flex flex-col gap-3 md:col-span-2 md:flex-row md:items-center md:justify-between">
        <p
          aria-live="polite"
          className={cn(
            "flex items-start gap-2 text-sm",
            result?.ok ? "text-[#0f6b32]" : "text-[#8a4b00]",
            !result && "sr-only",
          )}
        >
          {result?.ok ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" /> : null}
          {result?.text ?? ""}
        </p>
        <Button type="submit" loading={isSubmitting} arrow className="w-full md:ml-auto md:w-auto">
          {t("Request this route")}
        </Button>
      </div>
    </form>
  );
}
