"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailPlus } from "lucide-react";

import { STAFF_ROLES } from "@/lib/auth/roles";
import type { AuthActionResult } from "@/lib/auth/schemas";
import { STAFF_ROLE_INFO, staffInviteSchema, type StaffInvite, type StaffInviteInput } from "@/lib/staff/schema";
import { inviteStaff } from "@/server/actions/staff";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox, type SelectOption } from "@/components/ui/select";
import { applyFieldErrors, FormStatus } from "@/components/security/form-status";

const NONE = "none";

export function StaffInviteForm({ countries, offices }: { countries: SelectOption[]; offices: SelectOption[] }) {
  const router = useRouter();
  const [result, setResult] = React.useState<AuthActionResult | null>(null);
  const form = useForm<StaffInviteInput, unknown, StaffInvite>({
    resolver: zodResolver(staffInviteSchema),
    mode: "onTouched",
    defaultValues: { email: "", roles: [], countryCode: "", officeId: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    const res = await inviteStaff({
      ...values,
      countryCode: values.countryCode ?? "",
      officeId: values.officeId ?? "",
    });
    if (applyFieldErrors(res, form.setError as never)) return;
    if (res.status === "ok") {
      form.reset();
      router.refresh();
    }
    setResult(res);
  });

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Invite a staff member" className="grid gap-5">
      <Field label="Work email" error={errors.email?.message} required hint="They'll get an email to set a password.">
        {(p) => <Input {...p} {...form.register("email")} type="email" autoComplete="off" inputMode="email" />}
      </Field>

      <fieldset className="flex flex-col gap-2" aria-describedby={errors.roles ? "roles-error" : undefined}>
        <legend className="mb-1 text-sm font-medium">
          Roles{" "}
          <span aria-hidden className="text-danger">
            *
          </span>
          <span className="sr-only">(required)</span>
        </legend>
        <Controller
          control={form.control}
          name="roles"
          render={({ field }) => (
            <div className="grid gap-2 sm:grid-cols-2">
              {STAFF_ROLES.map((role) => {
                const checked = (field.value ?? []).includes(role);
                const id = `role-${role}`;
                return (
                  <label
                    key={role}
                    htmlFor={id}
                    className="flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition-colors hover:border-slate-400 has-[[data-state=checked]]:border-blue-600 has-[[data-state=checked]]:bg-accent/60"
                  >
                    <Checkbox
                      id={id}
                      checked={checked}
                      aria-invalid={errors.roles ? true : undefined}
                      onCheckedChange={(v) => {
                        const set = new Set(field.value ?? []);
                        if (v === true) set.add(role);
                        else set.delete(role);
                        field.onChange([...set]);
                      }}
                      onBlur={field.onBlur}
                      className="mt-0.5"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-semibold">{STAFF_ROLE_INFO[role].label}</span>
                      <span className="text-xs text-muted-foreground">{STAFF_ROLE_INFO[role].description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        />
        <p id="roles-error" aria-live="polite" className="text-xs font-medium text-danger dark:text-[#f8a3a3]">
          {errors.roles?.message ?? errors.roles?.root?.message ?? ""}
        </p>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Country scope"
          error={errors.countryCode?.message}
          hint="Required for country admins. Leave as none for global roles."
        >
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="countryCode"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  value={field.value || NONE}
                  onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  onBlur={field.onBlur}
                  options={[{ value: NONE, label: "No country scope" }, ...countries]}
                />
              )}
            />
          )}
        </Field>
        <Field label="Office scope" error={errors.officeId?.message} hint="Required for office managers.">
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="officeId"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  value={field.value || NONE}
                  onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                  onBlur={field.onBlur}
                  options={[{ value: NONE, label: "No office scope" }, ...offices]}
                />
              )}
            />
          )}
        </Field>
      </div>

      <FormStatus result={result} />
      <div>
        <Button type="submit" loading={isSubmitting}>
          <MailPlus aria-hidden /> Send invite
        </Button>
      </div>
    </form>
  );
}
