"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Mail, MessageSquareText, Smartphone } from "lucide-react";

import { loginSchema, phoneLoginSchema } from "@/lib/auth/schemas";
import { maskPhone } from "@/lib/auth-flows/next-context";
import { requestPhoneSignIn, resendSignupEmail, signInWithPassword, verifyPhoneSignIn } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { OtpField } from "@/components/ui/otp-field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormStatus } from "@/components/auth/form-status";
import { OAuthButton } from "@/components/auth/oauth-button";
import { PasswordInput } from "@/components/auth/password-input";
import { PhoneE164Input } from "@/components/auth/phone-e164-input";
import { ResendButton } from "@/components/auth/resend-button";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

const tabTrigger =
  "h-10 min-w-0 gap-2 rounded-full text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-navy-950 data-[state=active]:shadow-soft";

export function LoginForm({
  next,
  initialError,
  googleEnabled,
}: {
  next: string | null;
  initialError: string | null;
  googleEnabled: boolean;
}) {
  const [status, setStatus] = React.useState<StatusMessage>(
    initialError ? { tone: "error", text: initialError } : null,
  );
  return (
    <div className="flex flex-col gap-6">
      {status && status.code !== "email_not_confirmed" ? (
        <FormStatus tone={status.tone}>{status.text}</FormStatus>
      ) : null}
      <Tabs defaultValue="email" onValueChange={() => setStatus(null)} className="gap-6">
        <TabsList className="grid h-12 w-full grid-cols-2 rounded-full bg-slate-100 p-1 group-data-[orientation=horizontal]/tabs:h-12">
          <TabsTrigger value="email" className={tabTrigger}>
            <Mail aria-hidden />
            Email
          </TabsTrigger>
          <TabsTrigger value="phone" className={tabTrigger}>
            <Smartphone aria-hidden />
            Phone code
          </TabsTrigger>
        </TabsList>
        <TabsContent value="email">
          <EmailLogin next={next} status={status} setStatus={setStatus} />
        </TabsContent>
        <TabsContent value="phone">
          <PhoneLogin next={next} setStatus={setStatus} />
        </TabsContent>
      </Tabs>
      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3 text-xs font-medium tracking-[0.12em] text-slate-600 uppercase">
            <span className="h-px flex-1 bg-slate-100" aria-hidden />
            or
            <span className="h-px flex-1 bg-slate-100" aria-hidden />
          </div>
          <OAuthButton next={next} onError={(text) => setStatus({ tone: "error", text })} />
        </>
      ) : null}
    </div>
  );
}

type SetStatus = (s: StatusMessage) => void;

function useGo() {
  const router = useRouter();
  return (to: string) => {
    router.replace(to);
    router.refresh();
  };
}

function EmailLogin({ next, status, setStatus }: { next: string | null; status: StatusMessage; setStatus: SetStatus }) {
  const go = useGo();
  const form = useForm<z.input<typeof loginSchema>, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", next: next ?? undefined },
  });
  const { errors, isSubmitting } = form.formState;
  const email = useWatch({ control: form.control, name: "email" });

  const onSubmit = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await signInWithPassword(data);
    if (res.status === "ok" && res.redirectTo) return go(res.redirectTo);
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    if (res.status === "error" && res.code === "invalid_credentials") form.setFocus("password");
    setStatus(statusFromResult(res));
  });

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Sign in with email" className="flex flex-col gap-5">
      {status?.code === "email_not_confirmed" ? (
        <FormStatus
          tone="warning"
          title="Confirm your email first"
          action={
            <ResendButton
              size="sm"
              label="Resend confirmation email"
              onResend={() => resendSignupEmail({ email })}
              onResult={(r) => {
                const s = statusFromResult(r);
                if (s && r.status !== "ok") setStatus(s);
              }}
            />
          }
        >
          We sent a link to {email} when you signed up. Open it to activate your account, or get a new one.
        </FormStatus>
      ) : null}
      <Field label="Email" error={errors.email?.message} required>
        {(p) => (
          <Input
            {...p}
            {...form.register("email")}
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
          />
        )}
      </Field>
      <div className="flex flex-col gap-2">
        <Field label="Password" error={errors.password?.message} required>
          {(p) => <PasswordInput {...p} {...form.register("password")} autoComplete="current-password" />}
        </Field>
        <Link
          href="/forgot-password"
          className="self-end rounded text-sm font-medium text-blue-700 underline dark:text-highlight-offset-4 outline-none hover:underline focus-visible:ring-4 focus-visible:ring-blue-500/20"
        >
          Forgot password?
        </Link>
      </div>
      <Button type="submit" size="lg" arrow loading={isSubmitting} className="w-full justify-between pl-6">
        Sign in
      </Button>
    </form>
  );
}

function PhoneLogin({ next, setStatus }: { next: string | null; setStatus: SetStatus }) {
  const go = useGo();
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | undefined>();
  const [verifying, setVerifying] = React.useState(false);
  const codeRef = React.useRef<HTMLDivElement>(null);

  const form = useForm<z.input<typeof phoneLoginSchema>, unknown, z.output<typeof phoneLoginSchema>>({
    resolver: zodResolver(phoneLoginSchema),
    defaultValues: { phone: "", next: next ?? undefined },
  });
  const { errors, isSubmitting } = form.formState;

  const send = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await requestPhoneSignIn(data);
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    if (res.status === "ok") {
      setSentTo(data.phone);
      setCode("");
      setCodeError(undefined);
      requestAnimationFrame(() => codeRef.current?.querySelector("input")?.focus());
    }
    setStatus(statusFromResult(res));
  });

  const verify = async (value: string) => {
    if (!sentTo) return;
    if (!/^\d{6}$/.test(value)) return setCodeError("Enter the 6-digit code");
    setVerifying(true);
    setCodeError(undefined);
    const res = await verifyPhoneSignIn({ phone: sentTo, code: value, next: next ?? undefined });
    setVerifying(false);
    if (res.status === "ok" && res.redirectTo) return go(res.redirectTo);
    if (res.status === "invalid") {
      setCodeError(res.fieldErrors.code?.[0] ?? res.fieldErrors.phone?.[0] ?? "Check the code and try again.");
      setCode("");
      return;
    }
    setStatus(statusFromResult(res));
  };

  if (sentTo) {
    return (
      <form
        noValidate
        aria-label="Enter your sign-in code"
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(code);
        }}
      >
        <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          <MessageSquareText className="mt-0.5 size-4.5 shrink-0 text-blue-700" aria-hidden />
          <p>
            Enter the code sent to <span className="font-mono text-slate-900">{maskPhone(sentTo)}</span>. It comes by
            SMS from “JMS” and expires in a few minutes.
          </p>
        </div>
        <div ref={codeRef}>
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
          Verify and sign in
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="link" onClick={() => setSentTo(null)}>
            Use a different number
          </Button>
          <ResendButton
            size="sm"
            label="Resend code"
            startCoolingDown
            onResend={() => requestPhoneSignIn({ phone: sentTo, next: next ?? undefined })}
            onResult={(r) => setStatus(statusFromResult(r))}
          />
        </div>
      </form>
    );
  }

  return (
    <form noValidate onSubmit={send} aria-label="Sign in with your phone" className="flex flex-col gap-5">
      <Field
        label="Mobile number"
        error={errors.phone?.message}
        required
        hint="Use the number you verified on your JMS account. We'll text you a sign-in code."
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
  );
}
