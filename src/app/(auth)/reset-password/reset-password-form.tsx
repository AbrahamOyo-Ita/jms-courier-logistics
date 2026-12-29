"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { resetPasswordSchema } from "@/lib/auth/schemas";
import { resetPassword } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormStatus } from "@/components/auth/form-status";
import { PasswordInput } from "@/components/auth/password-input";
import { StrengthMeter } from "@/components/auth/strength-meter";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

type Out = z.output<typeof resetPasswordSchema>;

export function ResetPasswordForm({
  invite,
  next,
  email,
  name,
}: {
  invite: boolean;
  next: string | null;
  email: string | null;
  name: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const form = useForm<Out>({
    // The schema is wrapped in a refinement, so its input type is `unknown`: type by output.
    resolver: zodResolver(resetPasswordSchema as unknown as z.ZodType<Out, Out>),
    mode: "onTouched",
    defaultValues: { password: "", confirm: "", email: email ?? "" },
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: "password" });
  const context = React.useMemo(() => [email ?? "", name ?? ""], [email, name]);

  const onSubmit = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await resetPassword({ ...data, invite, next: next ?? undefined });
    if (res.status === "ok" && res.redirectTo) {
      router.replace(res.redirectTo);
      router.refresh();
      return;
    }
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    setStatus(statusFromResult(res));
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-label={invite ? "Set your password" : "Choose a new password"}
      className="flex flex-col gap-5"
    >
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
      {email ? <input type="email" name="username" autoComplete="username" value={email} readOnly hidden /> : null}
      <div className="flex flex-col gap-2.5">
        <Field label="New password" error={errors.password?.message} required>
          {(p) => (
            <PasswordInput
              {...p}
              {...form.register("password")}
              autoComplete="new-password"
              aria-describedby={[p["aria-describedby"], "reset-strength"].filter(Boolean).join(" ")}
            />
          )}
        </Field>
        <StrengthMeter id="reset-strength" password={password ?? ""} context={context} />
      </div>
      <Field label="Confirm new password" error={errors.confirm?.message} required>
        {(p) => <PasswordInput {...p} {...form.register("confirm")} autoComplete="new-password" />}
      </Field>
      <Button type="submit" size="lg" arrow loading={isSubmitting} className="w-full justify-between pl-6">
        {invite ? "Set password and continue" : "Save new password"}
      </Button>
    </form>
  );
}
