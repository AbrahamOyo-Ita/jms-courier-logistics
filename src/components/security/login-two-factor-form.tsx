"use client";

import * as React from "react";

import type { AuthActionResult } from "@/lib/auth/schemas";
import { verifyLoginTwoFactor } from "@/server/actions/security";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { OtpField } from "@/components/ui/otp-field";
import { FormStatus } from "@/components/security/form-status";

/** Second step of sign-in for accounts with an authenticator app. */
export function LoginTwoFactorForm({ next }: { next?: string | null }) {
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const [result, setResult] = React.useState<AuthActionResult | null>(null);
  const [pending, start] = React.useTransition();

  const submit = (value = code) =>
    start(async () => {
      setResult(null);
      if (!/^\d{6}$/.test(value)) {
        setError("Enter the 6-digit code from your authenticator app");
        return;
      }
      setError(undefined);
      const res = await verifyLoginTwoFactor({ code: value, next: next ?? undefined });
      if (res.status === "ok") {
        window.location.assign(res.redirectTo ?? "/");
        return;
      }
      if (res.status === "invalid") {
        setError(res.fieldErrors.code?.[0] ?? "That code isn't right.");
        setCode("");
        return;
      }
      if (res.status === "error" && res.code === "signed_out") {
        window.location.assign(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
        return;
      }
      setResult(res);
    });

  return (
    <form
      noValidate
      aria-label="Two-factor verification"
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Field
        label="6-digit code"
        error={error}
        required
        hint="Open your authenticator app and enter the current code for JMS."
      >
        {(p) => (
          <OtpField
            id={p.id}
            aria-describedby={p["aria-describedby"]}
            invalid={p.invalid}
            value={code}
            onChange={setCode}
            onComplete={(v) => submit(v)}
            disabled={pending}
          />
        )}
      </Field>
      <FormStatus result={result} />
      <Button type="submit" size="lg" loading={pending} arrow className="w-full sm:w-auto">
        Verify and continue
      </Button>
    </form>
  );
}
