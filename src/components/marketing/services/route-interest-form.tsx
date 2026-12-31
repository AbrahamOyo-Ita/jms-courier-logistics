"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { cn } from "@/lib/utils";
import { routeInterestSchema } from "@/lib/marketing/schemas";
import { registerRouteInterest } from "@/server/actions/marketing";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useWords } from "@/components/marketing/words";

type FormIn = z.input<typeof routeInterestSchema>;
type FormOut = z.output<typeof routeInterestSchema>;

/**
 * "Notify me when this route opens" (A5 rule 1) for services or routes that are not
 * live yet. Saves to `route_interest` through the shared server action, which answers
 * honestly when no database is configured.
 */
export function RouteInterestForm({
  defaultDestination = "",
  service,
  className,
}: {
  defaultDestination?: string;
  /** Service name, used in the form label. */
  service?: string;
  className?: string;
}) {
  const t = useWords();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(routeInterestSchema),
    defaultValues: { email: "", originCity: "", destinationCity: defaultDestination, company: "" },
  });
  const { register, handleSubmit, formState, setError, reset } = form;

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    const res = await registerRouteInterest(values);
    if (res.status === "invalid") {
      for (const [k, v] of Object.entries(res.fieldErrors)) {
        if (v?.[0]) setError(k as keyof FormIn, { message: v[0] });
      }
      return;
    }
    if (res.status === "ok") reset({ email: "", originCity: "", destinationCity: defaultDestination, company: "" });
    setMessage({ ok: res.status === "ok", text: res.message });
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label={service ? `Notify me when ${service} opens on my route` : "Notify me when a route opens"}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-4 rounded-3xl border border-slate-900/15 bg-white p-6 md:grid-cols-[1fr_1fr_1.3fr_auto] md:items-start",
        className,
      )}
    >
      <Field label={t("From (city)")} error={formState.errors.originCity?.message} required>
        {(p) => (
          <Input {...p} autoComplete="address-level2" placeholder={t("e.g. Lagos")} {...register("originCity")} />
        )}
      </Field>
      <Field label={t("To (city)")} error={formState.errors.destinationCity?.message} required>
        {(p) => <Input {...p} placeholder={t("e.g. London")} {...register("destinationCity")} />}
      </Field>
      <Field label={t("Email")} error={formState.errors.email?.message} required>
        {(p) => <Input {...p} type="email" autoComplete="email" {...register("email")} />}
      </Field>
      <input {...register("company")} tabIndex={-1} autoComplete="off" aria-hidden className="hidden" defaultValue="" />
      <Button type="submit" loading={formState.isSubmitting} className="md:mt-[26px]">
        {t("Notify me")}
      </Button>
      <p
        aria-live="polite"
        className={cn(
          "text-sm md:col-span-4",
          message?.ok ? "text-[#0f6b32]" : "text-[#a51b1b]",
          !message && "sr-only",
        )}
      >
        {message?.text ?? ""}
      </p>
    </form>
  );
}
