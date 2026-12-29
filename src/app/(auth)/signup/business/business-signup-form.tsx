"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ArrowLeft, FileCheck2 } from "lucide-react";

import { BUSINESS_TYPES, BUSINESS_TYPE_LABELS, businessSignupSchema } from "@/lib/auth/schemas";
import { BUSINESS_STEPS, businessStepErrors, stepForErrors } from "@/lib/auth-flows/flows";
import { signUpBusiness } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Stepper } from "@/components/ui/stepper";
import { Textarea } from "@/components/ui/textarea";
import { FormStatus } from "@/components/auth/form-status";
import { PasswordInput } from "@/components/auth/password-input";
import { PhoneE164Input } from "@/components/auth/phone-e164-input";
import { StrengthMeter } from "@/components/auth/strength-meter";
import { COUNTRY_OPTIONS, Honeypot, TermsCheckbox } from "@/components/auth/signup-fields";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

type Out = z.output<typeof businessSignupSchema>;

const TYPE_OPTIONS = BUSINESS_TYPES.map((t) => ({ value: t, label: BUSINESS_TYPE_LABELS[t] }));
const STEPS = BUSINESS_STEPS.map(({ id, label, description }) => ({ id, label, description }));

export function BusinessSignupForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [step, setStep] = React.useState<0 | 1>(0);
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const firstRender = React.useRef(true);

  const form = useForm<Out>({
    // The schema is wrapped in a refinement, so its input type is `unknown`: type by output.
    resolver: zodResolver(businessSignupSchema as unknown as z.ZodType<Out, Out>),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      businessName: "",
      businessType: "" as Out["businessType"],
      registrationNumber: "",
      countryCode: "NG",
      city: "",
      businessAddress: "",
      acceptTerms: false as unknown as true,
      website: "",
      next: next ?? undefined,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [password, emailValue, fullName] = useWatch({ control: form.control, name: ["password", "email", "fullName"] });
  const context = React.useMemo(() => [emailValue ?? "", fullName ?? ""], [emailValue, fullName]);

  // Move focus to the step heading when the step changes (not on first load).
  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const continueToBusiness = () => {
    const errs = businessStepErrors(0, form.getValues() as Record<string, unknown>);
    form.clearErrors(BUSINESS_STEPS[0].fields as unknown as (keyof Out)[]);
    if (Object.keys(errs).length) {
      applyFieldErrors(form.setError, Object.fromEntries(Object.entries(errs).map(([k, v]) => [k, [v]])));
      return;
    }
    setStatus(null);
    setStep(1);
  };

  const onSubmit = form.handleSubmit(
    async (data) => {
      setStatus(null);
      const res = await signUpBusiness(data);
      if (res.status === "ok" && res.redirectTo) return router.push(res.redirectTo);
      if (res.status === "invalid") {
        setStep(stepForErrors(res.fieldErrors));
        requestAnimationFrame(() => applyFieldErrors(form.setError, res.fieldErrors));
      }
      setStatus(statusFromResult(res));
    },
    (errs) => {
      // Final submit found a problem on the owner step (e.g. edited back): go there.
      if (stepForErrors(errs) === 0) setStep(0);
    },
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        if (step === 0) {
          e.preventDefault();
          continueToBusiness();
          return;
        }
        void onSubmit(e);
      }}
      aria-label="Open a business account"
      className="relative flex flex-col gap-6"
    >
      <Stepper steps={STEPS} current={step} onStepClick={(i) => setStep(i as 0 | 1)} />
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-lg font-bold text-navy-950 outline-none">
        {step === 0 ? "Your details (account owner)" : "Your business"}
      </h2>

      <div className={step === 0 ? "flex flex-col gap-5" : "hidden"}>
        <Field label="Full name" error={errors.fullName?.message} required>
          {(p) => <Input {...p} {...form.register("fullName")} autoComplete="name" placeholder="Chidi Eze" />}
        </Field>
        <Field
          label="Work email"
          error={errors.email?.message}
          required
          hint="You'll sign in with this. We'll send a link to confirm it."
        >
          {(p) => (
            <Input
              {...p}
              {...form.register("email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@company.com"
            />
          )}
        </Field>
        <Field label="Mobile number" error={errors.phone?.message} required hint="We'll text a code to verify it.">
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
                aria-describedby={[p["aria-describedby"], "biz-password-strength"].filter(Boolean).join(" ")}
              />
            )}
          </Field>
          <StrengthMeter id="biz-password-strength" password={password ?? ""} context={context} />
        </div>
        <Button type="submit" size="lg" arrow className="mt-1 w-full justify-between pl-6">
          Continue to business details
        </Button>
      </div>

      <div className={step === 1 ? "flex flex-col gap-5" : "hidden"}>
        <Field label="Registered business name" error={errors.businessName?.message} required>
          {(p) => (
            <Input
              {...p}
              {...form.register("businessName")}
              autoComplete="organization"
              placeholder="As on your registration certificate"
            />
          )}
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Business type" error={errors.businessType?.message} required>
            {({ invalid: _invalid, ...p }) => (
              <Controller
                control={form.control}
                name="businessType"
                render={({ field }) => (
                  <SelectBox
                    {...p}
                    name={field.name}
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    options={TYPE_OPTIONS}
                    placeholder="Choose a type"
                  />
                )}
              />
            )}
          </Field>
          <Field
            label="Registration number (optional)"
            error={errors.registrationNumber?.message}
            hint="For example your CAC RC or BN number."
          >
            {(p) => (
              <Input
                {...p}
                {...form.register("registrationNumber")}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="RC 1234567"
                className="font-mono uppercase placeholder:font-sans"
              />
            )}
          </Field>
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
            {(p) => <Input {...p} {...form.register("city")} autoComplete="address-level2" placeholder="e.g. Abuja" />}
          </Field>
        </div>
        <Field label="Business address" error={errors.businessAddress?.message} required>
          {(p) => (
            <Textarea
              {...p}
              {...form.register("businessAddress")}
              rows={3}
              autoComplete="street-address"
              placeholder="Street, area and state"
            />
          )}
        </Field>
        <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          <FileCheck2 className="mt-0.5 size-4.5 shrink-0 text-blue-700" aria-hidden />
          <p>
            Next you&apos;ll verify your email and phone, then upload your registration certificate (CAC or equivalent),
            a director&apos;s ID and proof of address. You can explore your dashboard while we review them.
          </p>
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
        <div className="mt-1 flex flex-col-reverse gap-3 sm:flex-row">
          <Button type="button" variant="outline" size="lg" onClick={() => setStep(0)} className="sm:w-auto">
            <ArrowLeft aria-hidden />
            Back
          </Button>
          <Button
            type="submit"
            size="lg"
            arrow
            loading={isSubmitting}
            className="w-full justify-between pl-6 sm:flex-1"
          >
            Create business account
          </Button>
        </div>
      </div>
    </form>
  );
}
