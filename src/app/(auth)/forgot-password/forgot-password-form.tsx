"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { MailCheck } from "lucide-react";

import { forgotPasswordSchema } from "@/lib/auth/schemas";
import { requestPasswordReset } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormStatus } from "@/components/auth/form-status";
import { ResendButton } from "@/components/auth/resend-button";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

export function ForgotPasswordForm() {
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const doneRef = React.useRef<HTMLDivElement>(null);
  const form = useForm<z.input<typeof forgotPasswordSchema>, unknown, z.output<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await requestPasswordReset(data);
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    if (res.status === "ok") {
      setSentTo(data.email);
      requestAnimationFrame(() => doneRef.current?.focus());
      return;
    }
    setStatus(statusFromResult(res));
  });

  if (sentTo) {
    return (
      <div ref={doneRef} tabIndex={-1} className="flex flex-col gap-5 outline-none">
        <FormStatus tone="success" title="Check your email">
          If an account exists for <strong className="break-all">{sentTo}</strong>, we&apos;ve emailed a link to reset
          your password. It works once and expires soon.
        </FormStatus>
        <ul className="flex flex-col gap-2 text-sm text-slate-600">
          <li className="flex gap-2">
            <MailCheck className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden />
            No email after a minute? Check spam or junk, then try again.
          </li>
        </ul>
        <ResendButton
          size="lg"
          className="w-full"
          label="Send the link again"
          startCoolingDown
          onResend={() => requestPasswordReset({ email: sentTo })}
          onResult={(r) => setStatus(r.status === "ok" ? null : statusFromResult(r))}
        />
        <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
        <Button type="button" variant="link" className="self-start" onClick={() => setSentTo(null)}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Request a password reset link" className="flex flex-col gap-5">
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
      <Field label="Email" error={errors.email?.message} required>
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
      <Button type="submit" size="lg" arrow loading={isSubmitting} className="w-full justify-between pl-6">
        Email me a reset link
      </Button>
    </form>
  );
}
