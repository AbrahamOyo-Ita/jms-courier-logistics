"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck, CloudOff, MessageSquareWarning, Smartphone } from "lucide-react";

import { maskAccountNumber, type VerifiedPayout } from "@/lib/applications/bank";
import { canVisit, stepAfter, stepBefore } from "@/lib/applications/draft";
import type { KycDocument, KycKind } from "@/lib/applications/kyc";
import { mapMissing, type MissingItem } from "@/lib/applications/missing";
import {
  RIDER_MIN_AGE,
  RIDER_MIN_AGE_PLACEHOLDER,
  RIDER_MISSING,
  RIDER_STEPS,
  RIDER_STEP_IDS,
  VEHICLE_META,
  VEHICLE_TYPES,
  isRiderStep,
  latestDobFor,
  riderConsentSchema,
  riderOutstanding,
  riderPersonalSchema,
  riderVehicleSchema,
  riderCitySchema,
  type RiderConsent,
  type RiderDraftValues,
  type RiderPersonal,
  type RiderCity,
  type RiderStepId,
  type RiderVehicle,
} from "@/lib/applications/rider";
import type { RiderApplicationView } from "@/lib/applications/views";
import type { IsoDate } from "@/lib/dates/calendar";
import { formatIso } from "@/lib/dates/calendar";
import { saveRiderStep, submitRiderApplication, verifyRiderPayout } from "@/server/actions/applications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { SelectBox } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { applyServerResult } from "./form-utils";
import { KycUploader } from "./kyc-uploader";
import { PayoutAccount, type BankOption } from "./payout-account";
import { PhoneField } from "./phone-field";
import { ConsentItem, MissingList, PolicyLink, ReviewSummary, type ReviewGroup } from "./review-parts";
import { useApplicationDraft } from "./use-application-draft";
import { FormAlert, StepNav, WizardFrame } from "./wizard-frame";

export type CityOption = { id: string; name: string; region: string; country: string };

type Docs = Partial<Record<KycKind, KycDocument | null>>;

const DOC_FOR_STEP = { id_card: "id_card", licence: "drivers_licence", selfie: "selfie" } as const satisfies Partial<
  Record<RiderStepId, KycKind>
>;

function docsFrom(list: KycDocument[]): Docs {
  const out: Docs = {};
  for (const d of list) out[d.kind] ??= d;
  return out;
}

/** Rider application wizard (/partners/apply/rider). */
export function RiderApplication({
  view,
  live,
  userKey,
  banks,
  cities,
  today,
}: {
  view: RiderApplicationView;
  live: boolean;
  userKey: string;
  banks: BankOption[];
  cities: CityOption[];
  today: IsoDate;
}) {
  const router = useRouter();
  const startIndex = RIDER_STEP_IDS.indexOf(view.currentStep);
  const { state, dispatch, persist, clearDevice } = useApplicationDraft<RiderStepId, RiderDraftValues>({
    kind: "rider",
    userKey,
    isStep: isRiderStep,
    live,
    initial: {
      step: view.currentStep,
      completed: RIDER_STEP_IDS.slice(0, Math.max(startIndex, 0)) as RiderStepId[],
      values: view.values,
    },
  });
  const [docs, setDocs] = React.useState<Docs>(() => docsFrom(view.documents));
  const [localDocs, setLocalDocs] = React.useState<Set<KycKind>>(new Set());
  const [payout, setPayout] = React.useState<VerifiedPayout | null>(view.payout);

  const step = state.step;
  const goto = (s: RiderStepId) => dispatch({ type: "goto", step: s });
  const back = step === "personal" ? undefined : () => goto(stepBefore(RIDER_STEP_IDS, step));
  const next = stepAfter(RIDER_STEP_IDS, step);
  const visit = (s: RiderStepId) => canVisit(RIDER_STEP_IDS, state.completed, s);

  /** Steps with no form values: just move on (and record progress). */
  const advance = async () => {
    const res = await persist(step, next, undefined, () => saveRiderStep({ step, next }));
    return res.ok ? null : applyServerResult({ setError: () => undefined, getValues: () => ({}) }, res.result);
  };

  const banner = (
    <>
      {view.status === "rejected" ? (
        <div
          role="note"
          className="flex items-start gap-3 rounded-[20px] border border-danger/30 bg-danger/5 p-4 sm:p-5"
        >
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold">The JMS team asked for changes</p>
            <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-muted-foreground">
              {view.reviewNote || "Please review your details and documents, then resubmit."}
            </p>
          </div>
        </div>
      ) : null}
      {!live ? (
        <div className="flex items-start gap-3 rounded-[20px] border bg-card p-4 text-sm">
          <CloudOff className="mt-0.5 size-5 shrink-0 text-blue-700 dark:text-highlight" aria-hidden />
          <p className="text-slate-700 dark:text-muted-foreground">
            <span className="font-semibold text-foreground">Preview mode.</span> Applications open when JMS accounts go
            live. You can walk through every step now; your answers are saved on this device only and nothing is sent to
            JMS.
          </p>
        </div>
      ) : null}
    </>
  );

  const hasDoc = (k: KycKind) => Boolean(docs[k]) || localDocs.has(k);
  const setLocal = (k: KycKind) => (added: boolean) =>
    setLocalDocs((p) => {
      const n = new Set(p);
      if (added) n.add(k);
      else n.delete(k);
      return n;
    });

  return (
    <WizardFrame
      steps={RIDER_STEPS}
      current={step}
      completed={state.completed}
      canVisit={visit}
      onGoto={goto}
      save={state.save}
      live={live}
      banner={banner}
    >
      {step === "personal" ? (
        <PersonalStep
          today={today}
          defaults={state.values.personal}
          onSave={async (values) => {
            const res = await persist(step, next, { personal: values }, () =>
              saveRiderStep({ step: "personal", values, next }),
            );
            return res.ok ? null : res.result;
          }}
        />
      ) : null}

      {step === "phone" ? <PhoneStep view={view} live={live} onBack={back} onNext={advance} /> : null}

      {step === "id_card" || step === "licence" || step === "selfie" ? (
        <DocumentStep
          key={step}
          kind={DOC_FOR_STEP[step]}
          live={live}
          document={docs[DOC_FOR_STEP[step]] ?? null}
          onChange={(d) => setDocs((p) => ({ ...p, [DOC_FOR_STEP[step]]: d }))}
          localAdded={localDocs.has(DOC_FOR_STEP[step])}
          onLocalChange={setLocal(DOC_FOR_STEP[step])}
          onBack={back}
          onNext={advance}
        />
      ) : null}

      {step === "vehicle" ? (
        <VehicleStep
          defaults={state.values.vehicle}
          onBack={back}
          onSave={async (values) => {
            const res = await persist(step, next, { vehicle: values }, () =>
              saveRiderStep({ step: "vehicle", values, next }),
            );
            return res.ok ? null : res.result;
          }}
        />
      ) : null}

      {step === "city" ? (
        <CityStep
          cities={cities}
          defaults={state.values.city}
          onBack={back}
          onSave={async (values) => {
            const res = await persist(step, next, { city: values }, () =>
              saveRiderStep({ step: "city", values, next }),
            );
            return res.ok ? null : res.result;
          }}
        />
      ) : null}

      {step === "bank" ? (
        <SimpleStep onBack={back} onNext={advance}>
          <PayoutAccount
            banks={banks}
            payout={payout}
            onVerified={setPayout}
            verify={verifyRiderPayout}
            live={live}
            holderLabel="your name"
          />
          <p className="mt-4 text-sm text-muted-foreground">
            Use an account in your own name. Payout schedules and fees are explained when you&apos;re approved.
          </p>
        </SimpleStep>
      ) : null}

      {step === "consent" ? (
        <ConsentStep
          defaults={state.values.consent}
          onBack={back}
          onSave={async (values) => {
            const res = await persist(step, next, { consent: values }, () =>
              saveRiderStep({ step: "consent", values, next }),
            );
            return res.ok ? null : res.result;
          }}
        />
      ) : null}

      {step === "review" ? (
        <ReviewStep
          values={state.values}
          cities={cities}
          payout={payout}
          phoneVerified={view.phone.verified}
          phoneNumber={view.phone.number}
          hasDoc={hasDoc}
          live={live}
          today={today}
          onEdit={goto}
          onBack={back}
          onSubmitted={(to) => {
            clearDevice();
            router.push(to);
            router.refresh();
          }}
        />
      ) : null}
    </WizardFrame>
  );
}

type SaveFn<T> = (values: T) => Promise<Parameters<typeof applyServerResult>[1] | null>;

function PersonalStep({
  today,
  defaults,
  onSave,
}: {
  today: IsoDate;
  defaults: Partial<RiderPersonal> | undefined;
  onSave: SaveFn<RiderPersonal>;
}) {
  const schema = React.useMemo(() => riderPersonalSchema(today), [today]);
  const form = useForm<RiderPersonal>({
    resolver: zodResolver(schema),
    defaultValues: {
      dateOfBirth: defaults?.dateOfBirth ?? "",
      homeAddress: defaults?.homeAddress ?? "",
      emergencyContactName: defaults?.emergencyContactName ?? "",
      emergencyContactPhone: defaults?.emergencyContactPhone ?? "",
    },
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;
  const maxDob = latestDobFor(RIDER_MIN_AGE, today);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        setFormError(null);
        const res = await onSave(v);
        if (res) setFormError(applyServerResult(form, res));
      })}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Date of birth"
          required
          error={errors.dateOfBirth?.message}
          hint={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              You must be {RIDER_MIN_AGE} or older.
              <Badge variant="placeholder">{RIDER_MIN_AGE_PLACEHOLDER}</Badge>
            </span>
          }
        >
          {(f) => (
            <Controller
              control={form.control}
              name="dateOfBirth"
              render={({ field }) => (
                <DatePicker
                  id={f.id}
                  aria-describedby={f["aria-describedby"]}
                  aria-invalid={f["aria-invalid"]}
                  value={field.value || undefined}
                  onChange={(v) => field.onChange(v ?? "")}
                  min="1940-01-01"
                  max={maxDob}
                  placeholder="Choose your date of birth"
                />
              )}
            />
          )}
        </Field>
        <div className="hidden sm:block" />
        <Field
          label="Home address"
          required
          error={errors.homeAddress?.message}
          className="sm:col-span-2"
          hint="Street, area and city. We use it for background checks and never share it with customers."
        >
          {(f) => <Textarea {...f} rows={2} autoComplete="street-address" {...form.register("homeAddress")} />}
        </Field>
        <Field label="Emergency contact name" required error={errors.emergencyContactName?.message}>
          {(f) => <Input {...f} autoComplete="off" {...form.register("emergencyContactName")} />}
        </Field>
        <Field label="Emergency contact phone" required error={errors.emergencyContactPhone?.message}>
          {(f) => (
            <Controller
              control={form.control}
              name="emergencyContactPhone"
              render={({ field }) => (
                <PhoneField value={field.value} onChange={field.onChange} onBlur={field.onBlur} field={f} />
              )}
            />
          )}
        </Field>
      </div>
      <FormAlert message={formError} />
      <StepNav busy={isSubmitting} />
    </form>
  );
}

function SimpleStep({
  onBack,
  onNext,
  children,
  continueLabel,
}: {
  onBack?: () => void;
  onNext: () => Promise<string | null>;
  children: React.ReactNode;
  continueLabel?: string;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        setError(await onNext());
        setBusy(false);
      }}
    >
      {children}
      <FormAlert message={error} />
      <StepNav onBack={onBack} busy={busy} continueLabel={continueLabel} />
    </form>
  );
}

function PhoneStep({
  view,
  live,
  onBack,
  onNext,
}: {
  view: RiderApplicationView;
  live: boolean;
  onBack?: () => void;
  onNext: () => Promise<string | null>;
}) {
  const verified = view.phone.verified;
  return (
    <SimpleStep onBack={onBack} onNext={onNext} continueLabel={verified ? "Continue" : "Continue for now"}>
      {verified ? (
        <div className="flex items-start gap-4 rounded-[20px] border border-success/30 bg-success/[0.06] p-5">
          <BadgeCheck className="mt-0.5 size-6 shrink-0 text-success" aria-hidden />
          <div>
            <p className="font-semibold">Your phone number is verified</p>
            <p className="mt-1 font-mono text-sm text-slate-700 dark:text-muted-foreground">{view.phone.number}</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-[20px] border bg-slate-50/60 p-5 dark:bg-white/[0.02]">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-blue-700 dark:text-highlight">
              <Smartphone className="size-5" aria-hidden />
            </span>
            <div className="text-sm">
              <p className="text-base font-semibold">Confirm your number with a one-time code</p>
              <p className="mt-1 text-muted-foreground">
                Job offers, pickup codes and payout alerts go to this number, so we need to know it&apos;s yours.
                You&apos;ll come straight back here afterwards.
              </p>
            </div>
          </div>
          {live ? (
            <Button asChild arrow className="w-fit">
              <Link href="/verify-phone?next=/partners/apply/rider">Verify my phone</Link>
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Phone codes are sent when JMS accounts are live. In preview you can continue without it.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            You can continue and verify later, but you can&apos;t submit until it&apos;s done.
          </p>
        </div>
      )}
    </SimpleStep>
  );
}

function DocumentStep({
  kind,
  live,
  document,
  onChange,
  localAdded,
  onLocalChange,
  onBack,
  onNext,
}: {
  kind: KycKind;
  live: boolean;
  document: KycDocument | null;
  onChange: (d: KycDocument | null) => void;
  localAdded: boolean;
  onLocalChange: (added: boolean) => void;
  onBack?: () => void;
  onNext: () => Promise<string | null>;
}) {
  return (
    <SimpleStep
      onBack={onBack}
      onNext={async () => {
        if (live && !document) return "Add this document to continue.";
        return onNext();
      }}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_220px]">
        <KycUploader
          kind={kind}
          live={live}
          document={document}
          onChange={onChange}
          localAdded={localAdded}
          onLocalChange={onLocalChange}
        />
        <ul
          className="flex flex-col gap-2 self-start rounded-[20px] border p-4 text-sm"
          aria-label="Tips for a clear photo"
        >
          {(DOC_TIPS[kind] ?? []).map((t) => (
            <li key={t} className="flex gap-2">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-500" />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </SimpleStep>
  );
}

const DOC_TIPS: Partial<Record<KycKind, string[]>> = {
  id_card: ["Lay the card flat on a dark surface", "All four corners in the frame", "No glare over your photo or name"],
  drivers_licence: ["Use the front of the licence", "Check it hasn't expired", "Make sure the text is sharp"],
  selfie: ["Face a window or light", "Remove hat and sunglasses", "Hold the phone at eye level"],
};

function VehicleStep({
  defaults,
  onBack,
  onSave,
}: {
  defaults: Partial<RiderVehicle> | undefined;
  onBack?: () => void;
  onSave: SaveFn<RiderVehicle>;
}) {
  const form = useForm<RiderVehicle>({
    resolver: zodResolver(riderVehicleSchema),
    defaultValues: {
      vehicleType: defaults?.vehicleType,
      vehicleRegistration: defaults?.vehicleRegistration ?? "",
      plateNumber: defaults?.plateNumber ?? "",
    },
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        setFormError(null);
        const res = await onSave(v);
        if (res) setFormError(applyServerResult(form, res));
      })}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          Vehicle type
          <span aria-hidden className="text-danger">
            *
          </span>
        </legend>
        <Controller
          control={form.control}
          name="vehicleType"
          render={({ field }) => (
            <RadioGroup
              value={field.value ?? ""}
              onValueChange={field.onChange}
              aria-invalid={errors.vehicleType ? true : undefined}
              aria-describedby={errors.vehicleType ? "vehicle-type-error" : undefined}
              className="grid gap-3 sm:grid-cols-3"
            >
              {VEHICLE_TYPES.map((t) => (
                <RadioCard key={t} value={t} title={VEHICLE_META[t].label} description={VEHICLE_META[t].description} />
              ))}
            </RadioGroup>
          )}
        />
        <p id="vehicle-type-error" aria-live="polite" className="text-xs font-medium text-danger">
          {errors.vehicleType?.message ?? ""}
        </p>
      </fieldset>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <Field
          label="Vehicle registration number"
          required
          error={errors.vehicleRegistration?.message}
          hint="As shown on the vehicle licence or proof of ownership."
        >
          {(f) => (
            <Input
              {...f}
              autoCapitalize="characters"
              className="font-mono uppercase"
              {...form.register("vehicleRegistration")}
            />
          )}
        </Field>
        <Field label="Plate number" required error={errors.plateNumber?.message} hint="For example, ABC 123 XY">
          {(f) => (
            <Input
              {...f}
              autoCapitalize="characters"
              className="font-mono uppercase"
              {...form.register("plateNumber")}
            />
          )}
        </Field>
      </div>
      <FormAlert message={formError} />
      <StepNav onBack={onBack} busy={isSubmitting} />
    </form>
  );
}

function CityStep({
  cities,
  defaults,
  onBack,
  onSave,
}: {
  cities: CityOption[];
  defaults: Partial<RiderCity> | undefined;
  onBack?: () => void;
  onSave: SaveFn<RiderCity>;
}) {
  const form = useForm<RiderCity>({
    resolver: zodResolver(riderCitySchema),
    defaultValues: { serviceCityId: defaults?.serviceCityId ?? "" },
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        setFormError(null);
        const res = await onSave(v);
        if (res) setFormError(applyServerResult(form, res));
      })}
    >
      <Field
        label="Service city"
        required
        error={errors.serviceCityId?.message}
        hint="Jobs are offered in this city. You can ask the partner team to change it later."
        className="max-w-md"
      >
        {(f) => (
          <Controller
            control={form.control}
            name="serviceCityId"
            render={({ field }) => (
              <SelectBox
                {...f}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="Choose a city"
                options={cities.map((c) => ({ value: c.id, label: c.name, description: `${c.region}, ${c.country}` }))}
              />
            )}
          />
        )}
      </Field>
      <FormAlert message={formError} />
      <StepNav onBack={onBack} busy={isSubmitting} />
    </form>
  );
}

function ConsentStep({
  defaults,
  onBack,
  onSave,
}: {
  defaults: Partial<RiderConsent> | undefined;
  onBack?: () => void;
  onSave: SaveFn<RiderConsent>;
}) {
  const form = useForm<RiderConsent>({
    resolver: zodResolver(riderConsentSchema),
    defaultValues: {
      dataProcessing: defaults?.dataProcessing,
      backgroundChecks: defaults?.backgroundChecks,
      conduct: defaults?.conduct,
    } as RiderConsent,
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        setFormError(null);
        const res = await onSave(v);
        if (res) setFormError(applyServerResult(form, res));
      })}
    >
      <div className="flex flex-col gap-3">
        <Controller
          control={form.control}
          name="dataProcessing"
          render={({ field }) => (
            <ConsentItem
              id="consent-data"
              checked={field.value === true}
              onChange={field.onChange}
              error={errors.dataProcessing?.message}
            >
              I agree that JMS may process my personal data, ID documents and selfie to assess this application, as
              described in the <PolicyLink href="/legal/privacy">privacy policy</PolicyLink>.
            </ConsentItem>
          )}
        />
        <Controller
          control={form.control}
          name="backgroundChecks"
          render={({ field }) => (
            <ConsentItem
              id="consent-background"
              checked={field.value === true}
              onChange={field.onChange}
              error={errors.backgroundChecks?.message}
            >
              I consent to identity, licence and background checks with the relevant authorities and verification
              providers. <Badge variant="placeholder">[PLACEHOLDER: confirm background check scope and provider]</Badge>
            </ConsentItem>
          )}
        />
        <Controller
          control={form.control}
          name="conduct"
          render={({ field }) => (
            <ConsentItem
              id="consent-conduct"
              checked={field.value === true}
              onChange={field.onChange}
              error={errors.conduct?.message}
            >
              I&apos;ll follow JMS rider conduct standards: safe riding, careful handling, proof of delivery on every
              drop, and never carrying <PolicyLink href="/legal/prohibited-items">prohibited items</PolicyLink>. I
              accept the <PolicyLink href="/legal/terms">terms of service</PolicyLink>.
            </ConsentItem>
          )}
        />
      </div>
      <FormAlert message={formError} />
      <StepNav onBack={onBack} busy={isSubmitting} />
    </form>
  );
}

function ReviewStep({
  values,
  cities,
  payout,
  phoneVerified,
  phoneNumber,
  hasDoc,
  live,
  today,
  onEdit,
  onBack,
  onSubmitted,
}: {
  values: RiderDraftValues;
  cities: CityOption[];
  payout: VerifiedPayout | null;
  phoneVerified: boolean;
  phoneNumber: string | null;
  hasDoc: (k: KycKind) => boolean;
  live: boolean;
  today: IsoDate;
  onEdit: (s: RiderStepId) => void;
  onBack?: () => void;
  onSubmitted: (to: string) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [serverMissing, setServerMissing] = React.useState<MissingItem[]>([]);
  const p = values.personal ?? {};
  const v = values.vehicle ?? {};
  const city = cities.find((c) => c.id === values.city?.serviceCityId);
  const docKinds = (["id_card", "drivers_licence", "selfie"] as const).filter(hasDoc);
  const outstanding = mapMissing(
    riderOutstanding({ values, documents: docKinds, payoutVerified: Boolean(payout), phoneVerified, today }),
    RIDER_MISSING,
  );
  const missingText = "Not added yet";

  const groups: ReviewGroup<RiderStepId>[] = [
    {
      step: "personal",
      title: "About you",
      rows: [
        {
          label: "Date of birth",
          value: p.dateOfBirth ? formatIso(p.dateOfBirth) : missingText,
          ok: Boolean(p.dateOfBirth),
        },
        { label: "Home address", value: p.homeAddress || missingText, ok: Boolean(p.homeAddress) },
        {
          label: "Emergency contact",
          value: p.emergencyContactName ? `${p.emergencyContactName} · ${p.emergencyContactPhone ?? ""}` : missingText,
          ok: Boolean(p.emergencyContactName && p.emergencyContactPhone),
        },
      ],
    },
    {
      step: "phone",
      title: "Phone",
      rows: [
        {
          label: "Phone number",
          value: phoneVerified ? `${phoneNumber ?? ""} (verified)` : "Not verified yet",
          ok: phoneVerified,
        },
      ],
    },
    {
      step: "id_card",
      title: "Documents",
      rows: [
        { label: "Government ID", value: hasDoc("id_card") ? "Added" : missingText, ok: hasDoc("id_card") },
        {
          label: "Driver's licence",
          value: hasDoc("drivers_licence") ? "Added" : missingText,
          ok: hasDoc("drivers_licence"),
        },
        { label: "Selfie", value: hasDoc("selfie") ? "Added" : missingText, ok: hasDoc("selfie") },
      ],
    },
    {
      step: "vehicle",
      title: "Vehicle",
      rows: [
        {
          label: "Type",
          value: v.vehicleType ? VEHICLE_META[v.vehicleType].label : missingText,
          ok: Boolean(v.vehicleType),
        },
        {
          label: "Registration",
          value: v.vehicleRegistration ? <span className="font-mono">{v.vehicleRegistration}</span> : missingText,
          ok: Boolean(v.vehicleRegistration),
        },
        {
          label: "Plate number",
          value: v.plateNumber ? <span className="font-mono">{v.plateNumber}</span> : missingText,
          ok: Boolean(v.plateNumber),
        },
      ],
    },
    {
      step: "city",
      title: "Service city",
      rows: [{ label: "City", value: city ? `${city.name}, ${city.country}` : missingText, ok: Boolean(city) }],
    },
    {
      step: "bank",
      title: "Payout account",
      rows: [
        {
          label: "Account",
          value: payout ? (
            <>
              {payout.accountName} · {payout.bankName} ·{" "}
              <span className="font-mono">{maskAccountNumber(payout.accountNumber)}</span>
            </>
          ) : (
            "Not verified yet"
          ),
          ok: Boolean(payout),
        },
      ],
    },
    {
      step: "consent",
      title: "Consent",
      rows: [
        {
          label: "Consent",
          value: riderConsentSchema.safeParse(values.consent ?? {}).success ? "Given" : "Not given yet",
          ok: riderConsentSchema.safeParse(values.consent ?? {}).success,
        },
      ],
    },
  ];

  const submit = async () => {
    setBusy(true);
    setMessage(null);
    setServerMissing([]);
    try {
      const res = await submitRiderApplication();
      if (res.status === "ok") {
        onSubmitted(res.redirectTo ?? "/pending-approval");
        return;
      }
      if (res.status === "incomplete") setServerMissing(res.missing);
      else
        setMessage({
          tone: res.status === "unavailable" ? "info" : "error",
          text:
            res.status === "unavailable"
              ? `${res.message} Your answers are saved on this device.`
              : (res.message ?? "Please check your answers."),
        });
    } catch {
      setMessage({ tone: "error", text: "We couldn't reach JMS. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-col gap-4">
        <MissingList
          title="The database says these are still needed"
          items={serverMissing}
          onGo={onEdit}
          tone="danger"
        />
        {!serverMissing.length ? (
          <MissingList title="Still needed before you can submit" items={outstanding} onGo={onEdit} />
        ) : null}
        <ReviewSummary groups={groups} onEdit={onEdit} />
        <p className="text-sm text-muted-foreground">
          When you submit, your application is locked while the JMS partner team reviews it. You&apos;ll be able to edit
          it again only if the team asks for changes.
        </p>
      </div>
      {message ? (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={
            message.tone === "error"
              ? "mt-4 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-[#a51b1b] dark:text-[#f8a3a3]"
              : "mt-4 rounded-2xl border bg-accent/50 px-4 py-3 text-sm"
          }
        >
          {message.text}
        </p>
      ) : null}
      <StepNav
        onBack={onBack}
        busy={busy}
        continueLabel="Submit application"
        disabled={live && outstanding.length > 0}
      />
    </form>
  );
}
