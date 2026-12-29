"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { BellRing, Building2, CheckCircle2, CircleMinus, Download, MapPin, Smartphone, WifiOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { NOTIFICATION_CHANNELS, NOTIFICATION_GROUPS, addressSchema, type NotificationPrefs } from "@/lib/auth/schemas";
import {
  NOTIFICATION_CHANNEL_LABELS,
  NOTIFICATION_GROUP_LABELS,
  ONBOARDING_STEPS,
  setNotificationPref,
} from "@/lib/auth-flows/flows";
import { finishOnboarding, saveFirstAddress, saveNotificationPrefs } from "@/server/actions/onboarding";
import { usePwa } from "@/components/pwa/pwa-provider";
import { InstallAppButton } from "@/components/pwa/install-prompt";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { FormStatus } from "@/components/auth/form-status";
import { PhoneE164Input } from "@/components/auth/phone-e164-input";
import { COUNTRY_OPTIONS } from "@/components/auth/signup-fields";
import { applyFieldErrors, statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

export type OnboardingProfile = {
  name: string;
  phone: string;
  countryCode: string;
  city: string;
  prefs: NotificationPrefs;
  phoneVerified: boolean;
};

const LABEL_OPTIONS = ["Home", "Work", "Shop", "Other"].map((v) => ({ value: v, label: v }));

export function OnboardingWizard({
  profile,
  merchant,
  merchantVerified,
  fallbackPath,
}: {
  profile: OnboardingProfile;
  merchant: boolean;
  merchantVerified: boolean;
  fallbackPath: string;
}) {
  const [step, setStep] = React.useState(0);
  const [done, setDone] = React.useState<Record<string, boolean>>({});
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const mounted = React.useRef(false);

  React.useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const advance = (id: string, saved: boolean) => {
    setDone((d) => ({ ...d, [id]: saved }));
    setStep((s) => Math.min(s + 1, ONBOARDING_STEPS.length - 1));
  };

  return (
    <div className="flex flex-col gap-6">
      {merchant && !merchantVerified ? (
        <div className="flex flex-col gap-3 rounded-[20px] bg-navy-900 p-5 text-white sm:flex-row sm:items-center">
          <Building2 className="size-6 shrink-0 text-gold-400" aria-hidden />
          <p className="flex-1 text-sm text-white/85">
            <strong className="block text-base text-white">Verify your business to unlock full access</strong>
            Upload your registration certificate, a director&apos;s ID and proof of address. Until then your business
            dashboard is limited.
          </p>
          <Button asChild variant="gold" size="md" arrow>
            <Link href="/biz/verification">Upload documents</Link>
          </Button>
        </div>
      ) : null}

      <Stepper steps={[...ONBOARDING_STEPS]} current={step} onStepClick={setStep} />

      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        Step {step + 1} of {ONBOARDING_STEPS.length}: {ONBOARDING_STEPS[step]?.label}
      </h2>

      {step === 0 ? <AddressStep profile={profile} onDone={(saved) => advance("address", saved)} /> : null}
      {step === 1 ? (
        <NotificationsStep
          profile={profile}
          onDone={(saved) => advance("notifications", saved)}
          onBack={() => setStep(0)}
        />
      ) : null}
      {step === 2 ? <InstallStep done={done} fallbackPath={fallbackPath} onBack={() => setStep(1)} /> : null}
    </div>
  );
}

function StepFooter({
  onSkip,
  onBack,
  submitLabel,
  loading,
}: {
  onSkip: () => void;
  onBack?: () => void;
  submitLabel: string;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center justify-center gap-2 sm:justify-start">
        {onBack ? (
          <Button type="button" variant="ghost" size="sm" onClick={onBack}>
            Back
          </Button>
        ) : null}
        <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
          Skip for now
        </Button>
      </div>
      <Button type="submit" size="lg" arrow loading={loading} className="justify-between pl-6">
        {submitLabel}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// Step 1: first address
// ---------------------------------------------------------------------------------

function AddressStep({ profile, onDone }: { profile: OnboardingProfile; onDone: (saved: boolean) => void }) {
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const form = useForm<z.input<typeof addressSchema>, unknown, z.output<typeof addressSchema>>({
    resolver: zodResolver(addressSchema),
    mode: "onTouched",
    defaultValues: {
      label: "Home",
      contactName: profile.name,
      phone: profile.phone,
      line1: "",
      line2: "",
      city: profile.city,
      region: "",
      countryCode: profile.countryCode,
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (data) => {
    setStatus(null);
    const res = await saveFirstAddress(data);
    if (res.status === "ok") return onDone(true);
    if (res.status === "invalid") applyFieldErrors(form.setError, res.fieldErrors);
    setStatus(statusFromResult(res));
  });

  return (
    <form noValidate onSubmit={onSubmit} aria-label="Save your first address" className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-50 text-blue-700">
          <MapPin className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-display text-lg font-bold text-navy-950">Save your first address</p>
          <p className="text-sm text-slate-600">
            We&apos;ll fill it in for pickups and deliveries. You can add more in your address book.
          </p>
        </div>
      </div>
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
      <p className="border-t border-slate-100 pt-5 text-xs font-bold tracking-[0.12em] text-blue-700 uppercase">
        01 · Contact details
      </p>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
        <Field label="Label" error={errors.label?.message}>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="label"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  options={LABEL_OPTIONS}
                />
              )}
            />
          )}
        </Field>
        <Field label="Contact name" error={errors.contactName?.message} required>
          {(p) => <Input {...p} {...form.register("contactName")} autoComplete="name" />}
        </Field>
      </div>
      <Field label="Contact phone" error={errors.phone?.message} required>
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
      <p className="border-t border-slate-100 pt-5 text-xs font-bold tracking-[0.12em] text-blue-700 uppercase">
        02 · Pickup or delivery address
      </p>
      <Field label="Street address" error={errors.line1?.message} required>
        {(p) => (
          <Input
            {...p}
            {...form.register("line1")}
            autoComplete="address-line1"
            placeholder="House number and street"
          />
        )}
      </Field>
      <Field label="Apartment, landmark (optional)" error={errors.line2?.message}>
        {(p) => (
          <Input
            {...p}
            {...form.register("line2")}
            autoComplete="address-line2"
            placeholder="e.g. Flat 3, opposite the market"
          />
        )}
      </Field>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Field label="City" error={errors.city?.message} required>
          {(p) => <Input {...p} {...form.register("city")} autoComplete="address-level2" />}
        </Field>
        <Field label="State or region" error={errors.region?.message}>
          {(p) => <Input {...p} {...form.register("region")} autoComplete="address-level1" />}
        </Field>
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
                />
              )}
            />
          )}
        </Field>
      </div>
      <StepFooter onSkip={() => onDone(false)} submitLabel="Save and continue" loading={isSubmitting} />
    </form>
  );
}

// ---------------------------------------------------------------------------------
// Step 2: notification preferences
// ---------------------------------------------------------------------------------

function NotificationsStep({
  profile,
  onDone,
  onBack,
}: {
  profile: OnboardingProfile;
  onDone: (saved: boolean) => void;
  onBack: () => void;
}) {
  const [prefs, setPrefs] = React.useState<NotificationPrefs>(profile.prefs);
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const [saving, setSaving] = React.useState(false);

  return (
    <form
      noValidate
      aria-label="Choose how we keep you updated"
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setStatus(null);
        const res = await saveNotificationPrefs(prefs);
        setSaving(false);
        if (res.status === "ok") return onDone(true);
        setStatus(statusFromResult(res));
      }}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-50 text-blue-700">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-display text-lg font-bold text-navy-950">How should we keep you updated?</p>
          <p className="text-sm text-slate-600">
            In-app updates are always on, so you have a record of every step. Turn the others on or off.
          </p>
        </div>
      </div>
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
      <div className="grid gap-3">
        {NOTIFICATION_GROUPS.map((g) => (
          <fieldset key={g} className="min-w-0 rounded-[20px] border border-slate-100 bg-white p-4 sm:p-5">
            <legend className="sr-only">{NOTIFICATION_GROUP_LABELS[g].label}</legend>
            <div className="min-w-0">
              <p className="font-semibold text-slate-900">{NOTIFICATION_GROUP_LABELS[g].label}</p>
              <p className="mt-0.5 text-sm text-slate-600">{NOTIFICATION_GROUP_LABELS[g].description}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
                {NOTIFICATION_CHANNELS.map((c) => (
                  <div
                    key={c}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"
                  >
                    <label htmlFor={`pref-${g}-${c}`} className="text-sm font-medium text-slate-900">
                      {NOTIFICATION_CHANNEL_LABELS[c]}
                      <span className="sr-only"> for {NOTIFICATION_GROUP_LABELS[g].label.toLowerCase()}</span>
                    </label>
                    <Switch
                      id={`pref-${g}-${c}`}
                      checked={prefs[g][c]}
                      disabled={c === "in_app"}
                      onCheckedChange={(v) => setPrefs((p) => setNotificationPref(p, g, c, v))}
                      aria-describedby={c === "in_app" ? "in-app-note" : undefined}
                    />
                  </div>
                ))}
              </div>
            </div>
          </fieldset>
        ))}
      </div>
      <ul className="flex flex-col gap-2 text-sm text-slate-600">
        <li id="in-app-note" className="flex gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          In-app updates can&apos;t be turned off: they are your shipment record.
        </li>
        <li className="flex gap-2">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden />
          {profile.phoneVerified
            ? "SMS goes to your verified phone number."
            : "SMS needs a verified phone number. You can verify it from your account at any time."}
        </li>
        <li className="flex gap-2">
          <BellRing className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden />
          Push notifications need the JMS app installed and your permission, which we&apos;ll ask for later. On iPhone
          they only work once JMS is on your Home Screen (iOS 16.4 or later).
        </li>
      </ul>
      <StepFooter onSkip={() => onDone(false)} onBack={onBack} submitLabel="Save and continue" loading={saving} />
    </form>
  );
}

// ---------------------------------------------------------------------------------
// Step 3: install the app, then finish
// ---------------------------------------------------------------------------------

function InstallStep({
  done,
  fallbackPath,
  onBack,
}: {
  done: Record<string, boolean>;
  fallbackPath: string;
  onBack: () => void;
}) {
  const router = useRouter();
  const { standalone, ios, install } = usePwa();
  const [status, setStatus] = React.useState<StatusMessage>(null);
  const [finishing, setFinishing] = React.useState(false);

  const finish = async () => {
    setFinishing(true);
    setStatus(null);
    const res = await finishOnboarding();
    if (res.status === "ok" && res.redirectTo) {
      router.replace(res.redirectTo);
      router.refresh();
      return;
    }
    setFinishing(false);
    setStatus(statusFromResult(res));
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="relative overflow-hidden rounded-[24px] bg-navy-950 p-6 text-white sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-blue-600/40 blur-3xl"
        />
        <div className="relative flex flex-col gap-4">
          <span className="grid size-12 place-items-center rounded-2xl bg-gold-500 text-navy-950">
            <Download className="size-5.5" aria-hidden />
          </span>
          <p className="font-display text-2xl font-bold tracking-[-0.02em]">
            {standalone ? "You're using the JMS app" : "Put JMS on your home screen"}
          </p>
          <p className="max-w-prose text-sm text-white/80">
            {standalone
              ? "Your shipping account is one tap away. You'll receive delivery alerts after you allow notifications."
              : "Open JMS full screen, reach your shipments in one tap and get delivery alerts after you allow notifications. Install from your browser; no app store needed."}
          </p>
          {!standalone ? (
            <div className="flex flex-col gap-3 sm:flex-row">
              {ios ? (
                <Button variant="gold" size="lg" arrow onClick={() => void install()}>
                  Show me how (iPhone)
                </Button>
              ) : (
                <InstallAppButton variant="gold" size="lg" arrow>
                  Install the JMS app
                </InstallAppButton>
              )}
            </div>
          ) : null}
          <ul className="grid grid-cols-1 gap-2 pt-1 text-sm text-white/80 sm:grid-cols-3">
            <li className="flex items-center gap-2">
              <BellRing className="size-4 text-gold-400" aria-hidden />
              Delivery alerts
            </li>
            <li className="flex items-center gap-2">
              <WifiOff className="size-4 text-gold-400" aria-hidden />
              Works offline
            </li>
            <li className="flex items-center gap-2">
              <Smartphone className="size-4 text-gold-400" aria-hidden />
              No app store
            </li>
          </ul>
        </div>
      </div>
      {ios && !standalone ? (
        <p className="rounded-2xl bg-gold-100 p-4 text-sm text-[#6b3f00]">
          On iPhone, open this page in Safari, tap Share, then “Add to Home Screen”. Delivery notifications on iPhone
          only work after that.
        </p>
      ) : null}

      <div className="rounded-[20px] border border-slate-100 p-4 text-sm">
        <p className="font-semibold text-slate-900">Your setup</p>
        <ul className="mt-3 flex flex-col gap-3 text-slate-600">
          <SetupLine ok={done.address === true} label="First address" />
          <SetupLine ok={done.notifications === true} label="Notification preferences" />
          <SetupLine ok={standalone} label="App installed" />
        </ul>
      </div>

      <FormStatus
        tone={status?.tone}
        action={
          status && status.tone !== "success" ? (
            <Link href={fallbackPath} className="font-semibold underline underline-offset-4">
              Continue to your account
            </Link>
          ) : null
        }
      >
        {status?.text}
      </FormStatus>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button
          type="button"
          size="lg"
          arrow
          loading={finishing}
          onClick={() => void finish()}
          className="justify-between pl-6"
        >
          Finish and go to my account
        </Button>
      </div>
    </div>
  );
}

function SetupLine({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-start gap-2.5">
      {ok ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
      ) : (
        <CircleMinus className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
      )}
      <span className={cn("flex flex-1 flex-wrap items-baseline justify-between gap-x-3", ok && "text-slate-900")}>
        <span className="font-medium">{label}</span>
        <span className="text-xs text-slate-600">{ok ? "Done" : "Can do later"}</span>
      </span>
    </li>
  );
}
