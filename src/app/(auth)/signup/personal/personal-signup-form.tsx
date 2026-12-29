"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { personalSignupSchema } from "@/lib/auth/schemas";
import { signUpPersonal } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { FormStatus } from "@/components/auth/form-status";
import { PasswordInput } from "@/components/auth/password-input";
import { PhoneE164Input } from "@/components/auth/phone-e164-input";
import { StrengthMeter } from "@/components/auth/strength-meter";
import { COUNTRY_OPTIONS, Honeypot, TermsCheckbox } from "@/components/auth/signup-fields";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

type Out = z.output<typeof personalSignupSchema>;

export function PersonalSignupForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const form = useForm<Out>({
    // The schema is wrapped in a refinement, so its input type is `unknown`: type by output.
    resolver: zodResolver(personalSignupSchema as unknown as z.ZodType<Out, Out>),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      countryCode: "NG",
      city: "",
      acceptTerms: false as unknown as true,
      website: "",
      next: next ?? undefined,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [password, emailValue, fullName] = useWatch({ control: form.control, name: ["password", "email", "fullName"] });
  const context = React.useMemo(() => [emailValue ?? "", fullName ?? ""], [emailValue, fullName]);

  const onSubmit = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await signUpPersonal(data);
    if (res.status === "ok" && res.redirectTo) return router.push(res.redirectTo);
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    setStatus(statusFromResult(res));
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label="Create a personal account"
      className="relative flex flex-col gap-5"
    >
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
      <Field label="Full name" error={errors.fullName?.message} required>
        {(p) => <Input {...p} {...form.register("fullName")} autoComplete="name" placeholder="Ada Okafor" />}
      </Field>
      <Field label="Email" error={errors.email?.message} required hint="We'll send a link to confirm it.">
        {(p) => (
          <Input
            {...p}
            {...form.register("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
          />
        )}
      </Field>
      <Field
        label="Mobile number"
        error={errors.phone?.message}
        required
        hint="For delivery updates and sign-in codes."
      >
        {({ invalid, ...p }) => (
          <Controller
            control={form.control}
            name="phone"
            render={({ field }) => (
              <PhoneE164Input
                {...p}
                invalid={invalid}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        )}
      </Field>
      <div className="flex flex-col gap-2.5">
        <Field label="Password" error={errors.password?.message} required>
          {(p) => (
            <PasswordInput
              {...p}
              {...form.register("password")}
              autoComplete="new-password"
              aria-describedby={[p["aria-describedby"], "password-strength"].filter(Boolean).join(" ")}
            />
          )}
        </Field>
        <StrengthMeter id="password-strength" password={password ?? ""} context={context} />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Country" error={errors.countryCode?.message} required>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="countryCode"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  options={COUNTRY_OPTIONS}
                  placeholder="Choose a country"
                />
              )}
            />
          )}
        </Field>
        <Field label="City" error={errors.city?.message} required>
          {(p) => <Input {...p} {...form.register("city")} autoComplete="address-level2" placeholder="e.g. Lagos" />}
        </Field>
      </div>
      <Controller
        control={form.control}
        name="acceptTerms"
        render={({ field }) => (
          <TermsCheckbox
            checked={field.value === true}
            onCheckedChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.acceptTerms?.message}
          />
        )}
      />
      <Honeypot {...form.register("website")} />
      <Button type="submit" size="lg" arrow loading={isSubmitting} className="mt-1 w-full justify-between pl-6">
        Create account
      </Button>
    </form>
  );
}
