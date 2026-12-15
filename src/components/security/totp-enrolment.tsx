"use client";

import * as React from "react";
import { Check, Copy, KeyRound, ShieldCheck, Smartphone } from "lucide-react";

import type { AuthActionResult } from "@/lib/auth/schemas";
import { groupSecret } from "@/lib/security/qr";
import { startTotpEnrolment, verifyTotpEnrolment, type EnrolStartResult } from "@/server/actions/security";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { OtpField } from "@/components/ui/otp-field";
import { Stepper } from "@/components/ui/stepper";
import { FormStatus } from "@/components/security/form-status";

const STEPS = [
  { id: "name", label: "Get ready" },
  { id: "scan", label: "Scan the code" },
  { id: "verify", label: "Confirm" },
];

type Started = Extract<EnrolStartResult, { status: "started" }>;

/**
 * TOTP enrolment: enroll → show the QR code and secret → confirm a 6-digit code.
 * Focus moves to each step's heading so keyboard and screen reader users follow along.
 */
export function TotpEnrolment({ required, next }: { required: boolean; next?: string | null }) {
  const [step, setStep] = React.useState(0);
  const [name, setName] = React.useState("");
  const [factor, setFactor] = React.useState<Started | null>(null);
  const [code, setCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | undefined>();
  const [nameError, setNameError] = React.useState<string | undefined>();
  const [result, setResult] = React.useState<AuthActionResult | null>(null);
  const [pending, start] = React.useTransition();
  const [copied, setCopied] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const first = React.useRef(true);

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const begin = () =>
    start(async () => {
      setResult(null);
      setNameError(undefined);
      const res = await startTotpEnrolment({ friendlyName: name });
      if (res.status === "started") {
        setFactor(res);
        setStep(1);
        return;
      }
      if (res.status === "invalid") {
        setNameError(res.fieldErrors.friendlyName?.[0]);
        return;
      }
      setResult(res);
    });

  const verify = (value = code) =>
    start(async () => {
      setResult(null);
      if (!/^\d{6}$/.test(value)) {
        setCodeError("Enter the 6-digit code from your authenticator app");
        return;
      }
      setCodeError(undefined);
      const res = await verifyTotpEnrolment({ factorId: factor?.factorId, code: value, next, required });
      if (res.status === "ok") {
        setResult(res);
        window.location.assign(res.redirectTo ?? "/account/security");
        return;
      }
      if (res.status === "invalid") {
        setCodeError(res.fieldErrors.code?.[0] ?? "That code isn't right.");
        setCode("");
        return;
      }
      setResult(res);
    });

  const copy = async () => {
    if (!factor) return;
    try {
      await navigator.clipboard.writeText(factor.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const heading = (text: string) => (
    <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold tracking-tight outline-none">
      {text}
    </h2>
  );

  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={STEPS} current={step} />

      {step === 0 ? (
        <div className="flex flex-col gap-5">
          {heading("Get your authenticator app ready")}
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Smartphone,
                text: "Install an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password.",
              },
              { icon: KeyRound, text: "Scan the QR code we show you, or type in the set-up key." },
              { icon: ShieldCheck, text: "Enter the 6-digit code the app shows to confirm it works." },
            ].map((s, i) => (
              <li key={i} className="flex gap-3 rounded-2xl border bg-muted/40 p-4 text-sm">
                <s.icon className="mt-0.5 size-5 shrink-0 text-blue-600 dark:text-blue-500" aria-hidden />
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
          <form
            noValidate
            className="flex flex-col gap-4 md:max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              begin();
            }}
          >
            <Field
              label="Name for this app (optional)"
              hint="Helps you recognise it later, for example “Work phone”."
              error={nameError}
            >
              {(p) => (
                <Input
                  {...p}
                  value={name}
                  maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Authenticator app"
                  autoComplete="off"
                />
              )}
            </Field>
            <FormStatus result={result} />
            <div>
              <Button type="submit" loading={pending} arrow>
                Start set-up
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {step === 1 && factor ? (
        <div className="flex flex-col gap-5">
          {heading("Scan this code with your app")}
          <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
            <div className="grid size-56 place-items-center justify-self-center rounded-3xl border bg-white p-3 shadow-soft">
              {factor.qrCode ? (
                // A data URI from Supabase: next/image adds nothing for an inline SVG.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={factor.qrCode} alt="QR code to add JMS to your authenticator app" className="size-full" />
              ) : (
                <p className="p-4 text-center text-sm text-slate-600">
                  QR code unavailable. Use the set-up key instead.
                </p>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Can&apos;t scan? In your app choose “Enter a set-up key”, then type this key. It is time-based.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code
                  aria-label="Set-up key"
                  className="min-w-0 rounded-xl border bg-muted px-3 py-2 font-mono text-sm tracking-wider break-all"
                >
                  {groupSecret(factor.secret)}
                </code>
                <Button type="button" variant="outline" size="sm" onClick={copy}>
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {copied ? "Copied" : "Copy key"}
                </Button>
                <span className="sr-only" aria-live="polite">
                  {copied ? "Set-up key copied" : ""}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Keep this key private. Anyone with it can generate your sign-in codes.
              </p>
              <div>
                <Button type="button" onClick={() => setStep(2)} arrow>
                  I&apos;ve added it
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {step === 2 && factor ? (
        <form
          noValidate
          className="flex flex-col gap-5 md:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          {heading("Enter the 6-digit code")}
          <Field label="Code from your authenticator app" error={codeError} required>
            {(p) => (
              <OtpField
                id={p.id}
                aria-describedby={p["aria-describedby"]}
                invalid={p.invalid}
                value={code}
                onChange={setCode}
                onComplete={(v) => verify(v)}
                disabled={pending}
              />
            )}
          </Field>
          <FormStatus result={result} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={pending}>
              Turn on two-factor
            </Button>
            <Button type="button" variant="ghost" onClick={() => setStep(1)} disabled={pending}>
              Back to the code
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
