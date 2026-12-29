"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { MessageSquareText, PencilLine } from "lucide-react";

import { phoneLoginSchema } from "@/lib/auth/schemas";
import { maskPhone } from "@/lib/auth-flows/next-context";
import { sendPhoneCode, verifyPhoneCode } from "@/server/actions/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { OtpField } from "@/components/ui/otp-field";
import { FormStatus } from "@/components/auth/form-status";
import { PhoneE164Input } from "@/components/auth/phone-e164-input";
import { ResendButton } from "@/components/auth/resend-button";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

export function VerifyPhoneForm({ initialPhone, next }: { initialPhone: string | null; next: string | null }) {
  const router = useRouter();
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | undefined>();
  const [verifying, setVerifying] = React.useState(false);
  const codeBox = React.useRef<HTMLDivElement>(null);

  const form = useForm<z.input<typeof phoneLoginSchema>, unknown, z.output<typeof phoneLoginSchema>>({
    resolver: zodResolver(phoneLoginSchema),
    defaultValues: { phone: initialPhone ?? "", next: next ?? undefined },
  });
  const { errors, isSubmitting } = form.formState;

  const go = (to: string) => {
    router.replace(to);
    router.refresh();
  };

  const send = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await sendPhoneCode(data);
    if (res.status === "ok" && res.redirectTo) return go(res.redirectTo); // already verified
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    if (res.status === "ok") {
      setSentTo(data.phone);
      setCode("");
      setCodeError(undefined);
      requestAnimationFrame(() => codeBox.current?.querySelector("input")?.focus());
    }
    setStatus(statusFromResult(res));
  });

  const verify = async (value: string) => {
    if (!sentTo) return;
    if (!/^\d{6}$/.test(value)) return setCodeError("Enter the 6-digit code");
    setVerifying(true);
    setCodeError(undefined);
    const res = await verifyPhoneCode({ phone: sentTo, code: value, next: next ?? undefined });
    setVerifying(false);
    if (res.status === "ok" && res.redirectTo) return go(res.redirectTo);
    if (res.status === "invalid") {
      setCodeError(res.fieldErrors.code?.[0] ?? "Check the code and try again.");
      setCode("");
      return;
    }
    setStatus(statusFromResult(res));
  };

  return (
    <div className="flex flex-col gap-5">
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>

      {!sentTo ? (
        <form noValidate onSubmit={send} aria-label="Send a verification code" className="flex flex-col gap-5">
          <Field
            label="Mobile number"
            error={errors.phone?.message}
            required
            hint={initialPhone ? "This is the number on your account. Change it if it's not right." : undefined}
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
          <Button type="submit" size="lg" arrow loading={isSubmitting} className="w-full justify-between pl-6">
            Text me a code
          </Button>
        </form>
      ) : (
        <form
          noValidate
          aria-label="Enter your verification code"
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void verify(code);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">
              Code sent to <span className="font-mono text-slate-900">{maskPhone(sentTo)}</span>
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => setSentTo(null)}>
              <PencilLine aria-hidden />
              Change number
            </Button>
          </div>
          <div ref={codeBox}>
            <Field label="6-digit code" error={codeError} required>
              {(p) => (
                <OtpField
                  id={p.id}
                  aria-describedby={p["aria-describedby"]}
                  invalid={p.invalid}
                  value={code}
                  onChange={setCode}
                  onComplete={(v) => void verify(v)}
                  disabled={verifying}
                />
              )}
            </Field>
          </div>
          <Button type="submit" size="lg" arrow loading={verifying} className="w-full justify-between pl-6">
            Verify phone
          </Button>
          <ResendButton
            size="md"
            className="w-full"
            label="Resend code"
            startCoolingDown
            onResend={() => sendPhoneCode({ phone: sentTo, next: next ?? undefined })}
            onResult={(r) => setStatus(statusFromResult(r))}
          />
        </form>
      )}

      <div className="flex gap-3 rounded-2xl border border-slate-100 p-4 text-sm text-slate-600">
        <MessageSquareText className="mt-0.5 size-4.5 shrink-0 text-blue-700" aria-hidden />
        <div className="flex flex-col gap-1.5">
          <p>
            The code arrives by SMS from sender ID <strong className="text-slate-900">“JMS”</strong>{" "}
            <Badge variant="placeholder" className="align-middle">
              [PLACEHOLDER: SMS sender ID to be registered]
            </Badge>
            . It expires after a few minutes. Never share it with anyone, including people who say they work for JMS.
          </p>
          <p>On iPhone and Android, the code can fill in automatically from the message.</p>
        </div>
      </div>
    </div>
  );
}
