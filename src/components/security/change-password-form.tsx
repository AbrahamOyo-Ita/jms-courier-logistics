"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { changePasswordSchema, type AuthActionResult } from "@/lib/auth/schemas";
import { changePassword } from "@/server/actions/security";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { applyFieldErrors, FormStatus } from "@/components/security/form-status";
import { PasswordInput } from "@/components/security/password-input";
import { StrengthMeter } from "@/components/security/strength-meter";

type Values = { current: string; password: string; confirm: string; email?: string };

export function ChangePasswordForm({ email }: { email: string | null }) {
  const [result, setResult] = React.useState<AuthActionResult | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(changePasswordSchema as unknown as z.ZodType<Values, Values>),
    mode: "onTouched",
    defaultValues: { current: "", password: "", confirm: "", email: email ?? undefined },
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: "password" }) ?? "";
  const context = React.useMemo(() => (email ? [email] : []), [email]);

  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    const res = await changePassword({ current: values.current, password: values.password, confirm: values.confirm });
    if (applyFieldErrors(res, form.setError as never)) {
      const first = Object.keys(res.status === "invalid" ? res.fieldErrors : {})[0];
      if (first) form.setFocus(first as keyof Values);
      return;
    }
    if (res.status === "ok") form.reset({ current: "", password: "", confirm: "", email: email ?? undefined });
    setResult(res);
  });

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Change password" className="grid gap-4 md:max-w-xl">
      {/* Lets password managers pair the new password with the right account. */}
      <input type="email" name="username" autoComplete="username" value={email ?? ""} readOnly hidden />
      <Field label="Current password" error={errors.current?.message} required>
        {(p) => <PasswordInput {...p} {...form.register("current")} autoComplete="current-password" />}
      </Field>
      <Field
        label="New password"
        error={errors.password?.message}
        required
        hint="At least 10 characters. A short phrase of unrelated words works well."
      >
        {(p) => (
          <div className="flex flex-col gap-2">
            <PasswordInput {...p} {...form.register("password")} autoComplete="new-password" />
            <StrengthMeter password={password} context={context} />
          </div>
        )}
      </Field>
      <Field label="Confirm new password" error={errors.confirm?.message} required>
        {(p) => <PasswordInput {...p} {...form.register("confirm")} autoComplete="new-password" />}
      </Field>
      <FormStatus result={result} />
      <div>
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
      </div>
    </form>
  );
}
