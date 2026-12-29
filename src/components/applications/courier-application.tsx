"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CloudOff, MessageSquareWarning, Plus, Trash2, X } from "lucide-react";

import { maskAccountNumber, type VerifiedPayout } from "@/lib/applications/bank";
import {
  COURIER_MISSING,
  COURIER_STEPS,
  COURIER_STEP_IDS,
  ROUTE_MODES,
  courierAreasSchema,
  courierCompanySchema,
  courierConsentSchema,
  courierContactSchema,
  courierFleetSchema,
  courierOutstanding,
  isCourierStep,
  type CourierAreas,
  type CourierCompany,
  type CourierCompanyInput,
  type CourierConsent,
  type CourierContact,
  type CourierDraftValues,
  type CourierFleet,
  type CourierFleetInput,
  type CourierStepId,
  type RouteMode,
} from "@/lib/applications/courier";
import { canVisit, stepAfter, stepBefore } from "@/lib/applications/draft";
import type { KycDocument, KycKind } from "@/lib/applications/kyc";
import { mapMissing, type MissingItem } from "@/lib/applications/missing";
import type { CourierApplicationView } from "@/lib/applications/views";
import { BUSINESS_TYPES, BUSINESS_TYPE_LABELS } from "@/lib/auth/schemas";
import { PHONE_COUNTRIES } from "@/lib/phone";
import { saveCourierStep, submitCourierApplication, verifyCourierPayout } from "@/server/actions/applications";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { applyServerResult } from "./form-utils";
import { KycUploader } from "./kyc-uploader";
import { PayoutAccount, type BankOption } from "./payout-account";
import { PhoneField } from "./phone-field";
import type { CityOption } from "./rider-application";
import { ConsentItem, MissingList, PolicyLink, ReviewSummary, type ReviewGroup } from "./review-parts";
import { useApplicationDraft } from "./use-application-draft";
import { FormAlert, StepNav, WizardFrame } from "./wizard-frame";

type Docs = Partial<Record<KycKind, KycDocument | null>>;
type ServerResult = Parameters<typeof applyServerResult>[1];
type SaveFn<T> = (values: T) => Promise<ServerResult | null>;

const COUNTRY_OPTIONS = PHONE_COUNTRIES.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}` }));
const BUSINESS_TYPE_OPTIONS = BUSINESS_TYPES.map((t) => ({ value: t, label: BUSINESS_TYPE_LABELS[t] }));
const MODE_LABEL: Record<RouteMode, string> = { road: "Road", air: "Air", sea: "Sea" };

function docsFrom(list: KycDocument[]): Docs {
  const out: Docs = {};
  for (const d of list) out[d.kind] ??= d;
  return out;
}

/** Courier and freight company application wizard (/partners/apply/courier). */
export function CourierApplication({
  view,
  live,
  userKey,
  banks,
  cities,
}: {
  view: CourierApplicationView;
  live: boolean;
  userKey: string;
  banks: BankOption[];
  cities: CityOption[];
}) {
  const router = useRouter();
  const startIndex = COURIER_STEP_IDS.indexOf(view.currentStep);
  const { state, dispatch, persist, clearDevice } = useApplicationDraft<CourierStepId, CourierDraftValues>({
    kind: "courier",
    userKey,
    isStep: isCourierStep,
    live,
    initial: {
      step: view.currentStep,
      completed: COURIER_STEP_IDS.slice(0, Math.max(startIndex, 0)) as CourierStepId[],
      values: view.values,
    },
  });
  const [organizationId, setOrganizationId] = React.useState<string | null>(view.organizationId);
  const [docs, setDocs] = React.useState<Docs>(() => docsFrom(view.documents));
  const [localDocs, setLocalDocs] = React.useState<Set<KycKind>>(new Set());
  const [payout, setPayout] = React.useState<VerifiedPayout | null>(view.payout);

  const step = state.step;
  const goto = (s: CourierStepId) => dispatch({ type: "goto", step: s });
  const back = step === "company" ? undefined : () => goto(stepBefore(COURIER_STEP_IDS, step));
  const next = stepAfter(COURIER_STEP_IDS, step);
  const visit = (s: CourierStepId) => canVisit(COURIER_STEP_IDS, state.completed, s);

  /** Every step after "company" needs the company record when accounts are live. */
  const needsOrg = (): ServerResult | null =>
    live && !organizationId ? { status: "error", message: "Save your company details first." } : null;

  const advance = async (): Promise<string | null> => {
    const missingOrg = needsOrg();
    if (missingOrg) return applyServerResult({ setError: () => undefined, getValues: () => ({}) }, missingOrg);
    const res = await persist(step, next, undefined, () =>
      saveCourierStep({ step, organizationId: organizationId ?? undefined, next }),
    );
    return res.ok ? null : applyServerResult({ setError: () => undefined, getValues: () => ({}) }, res.result);
  };

  const saveStep =
    <K extends "areas" | "fleet" | "contact" | "consent">(key: K) =>
    async (values: NonNullable<CourierDraftValues[K]>): Promise<ServerResult | null> => {
      const missingOrg = needsOrg();
      if (missingOrg) return missingOrg;
      const res = await persist(step, next, { [key]: values } as Partial<CourierDraftValues>, () =>
        saveCourierStep({ step: key, organizationId: organizationId ?? undefined, values, next }),
      );
      return res.ok ? null : res.result;
    };

  const hasDoc = (k: KycKind) => Boolean(docs[k]) || localDocs.has(k);
  const setLocal = (k: KycKind) => (added: boolean) =>
    setLocalDocs((p) => {
      const n = new Set(p);
      if (added) n.add(k);
      else n.delete(k);
      return n;
    });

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
              {view.reviewNote || "Please review your company details and documents, then resubmit."}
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

  return (
    <WizardFrame
      steps={COURIER_STEPS}
      current={step}
      completed={state.completed}
      canVisit={visit}
      onGoto={goto}
      save={state.save}
      live={live}
      banner={banner}
    >
      {step === "company" ? (
        <CompanyStep
          defaults={state.values.company}
          onSave={async (values) => {
            const res = await persist(step, next, { company: values }, async () => {
              const r = await saveCourierStep({
                step: "company",
                organizationId: organizationId ?? undefined,
                values,
                next,
              });
              if (r.status === "ok") setOrganizationId(r.data.organizationId);
              return r;
            });
            return res.ok ? null : res.result;
          }}
        />
      ) : null}

      {step === "licence" ? (
        <SimpleStep
          onBack={back}
          onNext={async () => {
            if (live && !docs.operating_licence) return "Upload your operating licence to continue.";
            return advance();
          }}
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <KycUploader
              kind="operating_licence"
              organizationId={organizationId}
              live={live}
              document={docs.operating_licence ?? null}
              onChange={(d) => setDocs((p) => ({ ...p, operating_licence: d }))}
              localAdded={localDocs.has("operating_licence")}
              onLocalChange={setLocal("operating_licence")}
            />
            <KycUploader
              kind="insurance_certificate"
              organizationId={organizationId}
              live={live}
              required={false}
              document={docs.insurance_certificate ?? null}
              onChange={(d) => setDocs((p) => ({ ...p, insurance_certificate: d }))}
              localAdded={localDocs.has("insurance_certificate")}
              onLocalChange={setLocal("insurance_certificate")}
            />
          </div>
        </SimpleStep>
      ) : null}

      {step === "areas" ? (
        <AreasStep cities={cities} defaults={state.values.areas} onBack={back} onSave={saveStep("areas")} />
      ) : null}

      {step === "fleet" ? <FleetStep defaults={state.values.fleet} onBack={back} onSave={saveStep("fleet")} /> : null}

      {step === "contact" ? (
        <ContactStep defaults={state.values.contact} onBack={back} onSave={saveStep("contact")} />
      ) : null}

      {step === "bank" ? (
        <SimpleStep onBack={back} onNext={advance}>
          <PayoutAccount
            banks={banks}
            payout={payout}
            onVerified={setPayout}
            verify={(input) =>
              organizationId
                ? verifyCourierPayout({ ...input, organizationId })
                : Promise.resolve({ status: "error", message: "Save your company details first." })
            }
            live={live}
            holderLabel="your company's registered name"
          />
          <p className="mt-4 text-sm text-muted-foreground">
            Settlements are paid only to an account in the company&apos;s registered name. Settlement terms are agreed
            when you&apos;re approved.
          </p>
        </SimpleStep>
      ) : null}

      {step === "consent" ? (
        <ConsentStep defaults={state.values.consent} onBack={back} onSave={saveStep("consent")} />
      ) : null}

      {step === "review" ? (
        <ReviewStep
          values={state.values}
          cities={cities}
          payout={payout}
          hasDoc={hasDoc}
          organizationId={organizationId}
          live={live}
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

function CompanyStep({
  defaults,
  onSave,
}: {
  defaults: Partial<CourierCompanyInput> | undefined;
  onSave: SaveFn<CourierCompany>;
}) {
  const form = useForm<CourierCompanyInput, unknown, CourierCompany>({
    resolver: zodResolver(courierCompanySchema),
    defaultValues: {
      name: defaults?.name ?? "",
      countryCode: defaults?.countryCode ?? "NG",
      businessType: defaults?.businessType,
      registrationNumber: defaults?.registrationNumber ?? "",
      address: defaults?.address ?? "",
      operatingLicenceNumber: defaults?.operatingLicenceNumber ?? "",
      yearEstablished: defaults?.yearEstablished ?? "",
      website: defaults?.website ?? "",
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
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Registered company name" required error={errors.name?.message} className="sm:col-span-2">
          {(f) => <Input {...f} autoComplete="organization" {...form.register("name")} />}
        </Field>
        <Field label="Country of registration" required error={errors.countryCode?.message}>
          {({ invalid: _invalid, ...f }) => (
            <Controller
              control={form.control}
              name="countryCode"
              render={({ field }) => (
                <SelectBox
                  {...f}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  options={COUNTRY_OPTIONS}
                  placeholder="Choose a country"
                />
              )}
            />
          )}
        </Field>
        <Field label="Business type" required error={errors.businessType?.message}>
          {({ invalid: _invalid, ...f }) => (
            <Controller
              control={form.control}
              name="businessType"
              render={({ field }) => (
                <SelectBox
                  {...f}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  options={BUSINESS_TYPE_OPTIONS}
                  placeholder="Choose a type"
                />
              )}
            />
          )}
        </Field>
        <Field
          label="Registration number"
          required
          error={errors.registrationNumber?.message}
          hint="CAC RC or BN number, or your country's equivalent."
        >
          {(f) => <Input {...f} className="font-mono uppercase" {...form.register("registrationNumber")} />}
        </Field>
        <Field
          label="Operating licence number"
          error={errors.operatingLicenceNumber?.message}
          hint="For example, your courier licence from the regulator."
        >
          {(f) => <Input {...f} className="font-mono uppercase" {...form.register("operatingLicenceNumber")} />}
        </Field>
        <Field label="Registered address" required error={errors.address?.message} className="sm:col-span-2">
          {(f) => <Textarea {...f} rows={2} autoComplete="street-address" {...form.register("address")} />}
        </Field>
        <Field label="Year established" error={errors.yearEstablished?.message}>
          {(f) => <Input {...f} inputMode="numeric" maxLength={4} {...form.register("yearEstablished")} />}
        </Field>
        <Field label="Website" error={errors.website?.message}>
          {(f) => <Input {...f} type="url" placeholder="https://" {...form.register("website")} />}
        </Field>
      </div>
      <FormAlert message={formError} />
      <StepNav busy={isSubmitting} />
    </form>
  );
}

function AreasStep({
  cities,
  defaults,
  onBack,
  onSave,
}: {
  cities: CityOption[];
  defaults: Partial<CourierAreas> | undefined;
  onBack?: () => void;
  onSave: SaveFn<CourierAreas>;
}) {
  const form = useForm<CourierAreas>({
    resolver: zodResolver(courierAreasSchema),
    defaultValues: { serviceAreas: defaults?.serviceAreas ?? [], routes: defaults?.routes ?? [] },
  });
  const routes = useFieldArray({ control: form.control, name: "routes" });
  const [formError, setFormError] = React.useState<string | null>(null);
  const { errors, isSubmitting } = form.formState;
  const options = cities.map((c) => ({
    value: c.id,
    label: c.name,
    hint: `${c.region}, ${c.country}`,
    group: c.country,
  }));
  const cityName = (id: string) => cities.find((c) => c.id === id)?.name ?? id;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        setFormError(null);
        const res = await onSave(v);
        if (res) setFormError(applyServerResult(form, res));
      })}
    >
      <Controller
        control={form.control}
        name="serviceAreas"
        render={({ field }) => (
          <Field
            label="Cities you cover"
            required
            error={errors.serviceAreas?.message ?? errors.serviceAreas?.root?.message}
            hint="Add every city where you pick up or deliver. Cities come from the JMS network list."
          >
            {(f) => (
              <div className="flex flex-col gap-3">
                <Combobox
                  id={f.id}
                  aria-describedby={f["aria-describedby"]}
                  invalid={f.invalid}
                  options={options.filter((o) => !field.value.includes(o.value))}
                  value={null}
                  onChange={(v) => v && field.onChange([...field.value, v])}
                  placeholder="Add a city"
                  searchPlaceholder="Search cities"
                  className="max-w-md"
                />
                {field.value.length ? (
                  <ul className="flex flex-wrap gap-2" aria-label="Cities you cover">
                    {field.value.map((id) => (
                      <li
                        key={id}
                        className="inline-flex items-center gap-1 rounded-full border bg-accent/60 py-1 pr-1 pl-3 text-sm"
                      >
                        {cityName(id)}
                        <button
                          type="button"
                          onClick={() => field.onChange(field.value.filter((x) => x !== id))}
                          className="grid size-7 place-items-center rounded-full hover:bg-background focus-visible:outline-2 focus-visible:outline-blue-500"
                          aria-label={`Remove ${cityName(id)}`}
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}
          </Field>
        )}
      />

      <fieldset className="mt-8 flex flex-col gap-4">
        <legend className="text-sm font-medium">Routes you run (optional)</legend>
        <p className="-mt-2 text-sm text-muted-foreground">
          City-to-city lanes and how you move them. This helps the JMS team match you to routes.
        </p>
        {routes.fields.map((r, i) => (
          <div key={r.id} className="grid gap-4 rounded-[20px] border p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
            <Field label="From" error={errors.routes?.[i]?.originCityId?.message}>
              {(f) => (
                <Controller
                  control={form.control}
                  name={`routes.${i}.originCityId`}
                  render={({ field }) => (
                    <Combobox
                      id={f.id}
                      aria-describedby={f["aria-describedby"]}
                      invalid={f.invalid}
                      options={options}
                      value={field.value || null}
                      onChange={(v) => field.onChange(v ?? "")}
                      placeholder="Origin city"
                      searchPlaceholder="Search cities"
                    />
                  )}
                />
              )}
            </Field>
            <Field label="To" error={errors.routes?.[i]?.destinationCityId?.message}>
              {(f) => (
                <Controller
                  control={form.control}
                  name={`routes.${i}.destinationCityId`}
                  render={({ field }) => (
                    <Combobox
                      id={f.id}
                      aria-describedby={f["aria-describedby"]}
                      invalid={f.invalid}
                      options={options}
                      value={field.value || null}
                      onChange={(v) => field.onChange(v ?? "")}
                      placeholder="Destination city"
                      searchPlaceholder="Search cities"
                    />
                  )}
                />
              )}
            </Field>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="sm:mt-7"
              onClick={() => routes.remove(i)}
              aria-label={`Remove route ${i + 1}`}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
            <Controller
              control={form.control}
              name={`routes.${i}.modes`}
              render={({ field }) => (
                <fieldset className="sm:col-span-3">
                  <legend className="mb-2 text-sm font-medium">Modes</legend>
                  <div className="flex flex-wrap gap-4">
                    {ROUTE_MODES.map((m) => {
                      const id = `route-${r.id}-${m}`;
                      return (
                        <label key={m} htmlFor={id} className="inline-flex min-h-11 items-center gap-2 text-sm">
                          <Checkbox
                            id={id}
                            checked={field.value?.includes(m) ?? false}
                            onCheckedChange={(c) =>
                              field.onChange(
                                c === true ? [...(field.value ?? []), m] : (field.value ?? []).filter((x) => x !== m),
                              )
                            }
                          />
                          {MODE_LABEL[m]}
                        </label>
                      );
                    })}
                  </div>
                  <p aria-live="polite" className="mt-1 text-xs font-medium text-danger">
                    {errors.routes?.[i]?.modes?.message ?? ""}
                  </p>
                </fieldset>
              )}
            />
          </div>
        ))}
        {routes.fields.length < 30 ? (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => routes.append({ originCityId: "", destinationCityId: "", modes: ["road"] })}
          >
            <Plus className="size-4" aria-hidden />
            Add a route
          </Button>
        ) : null}
      </fieldset>
      <FormAlert message={formError} />
      <StepNav onBack={onBack} busy={isSubmitting} />
    </form>
  );
}

const FLEET_FIELDS = [
  { name: "motorcycles", label: "Motorcycles" },
  { name: "vans", label: "Vans" },
  { name: "trucks", label: "Trucks" },
  { name: "other", label: "Other vehicles" },
] as const;

function FleetStep({
  defaults,
  onBack,
  onSave,
}: {
  defaults: Partial<CourierFleetInput> | undefined;
  onBack?: () => void;
  onSave: SaveFn<CourierFleet>;
}) {
  const form = useForm<CourierFleetInput, unknown, CourierFleet>({
    resolver: zodResolver(courierFleetSchema) as Resolver<CourierFleetInput, unknown, CourierFleet>,
    defaultValues: {
      motorcycles: defaults?.motorcycles ?? 0,
      vans: defaults?.vans ?? 0,
      trucks: defaults?.trucks ?? 0,
      other: defaults?.other ?? 0,
      notes: defaults?.notes ?? "",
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
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {FLEET_FIELDS.map((ff) => (
          <Field key={ff.name} label={ff.label} error={errors[ff.name]?.message}>
            {(f) => <Input {...f} type="number" min={0} inputMode="numeric" {...form.register(ff.name)} />}
          </Field>
        ))}
        <Field
          label="Notes"
          error={errors.notes?.message}
          className="col-span-2 lg:col-span-4"
          hint="Anything else: subcontracted trucks, cold chain, warehouses, airline or shipping line agreements."
        >
          {(f) => <Textarea {...f} rows={3} {...form.register("notes")} />}
        </Field>
      </div>
      <FormAlert message={formError} />
      <StepNav onBack={onBack} busy={isSubmitting} />
    </form>
  );
}

function ContactStep({
  defaults,
  onBack,
  onSave,
}: {
  defaults: Partial<CourierContact> | undefined;
  onBack?: () => void;
  onSave: SaveFn<CourierContact>;
}) {
  const form = useForm<CourierContact>({
    resolver: zodResolver(courierContactSchema),
    defaultValues: {
      name: defaults?.name ?? "",
      role: defaults?.role ?? "",
      email: defaults?.email ?? "",
      phone: defaults?.phone ?? "",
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
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" required error={errors.name?.message}>
          {(f) => <Input {...f} autoComplete="name" {...form.register("name")} />}
        </Field>
        <Field label="Role" required error={errors.role?.message}>
          {(f) => <Input {...f} autoComplete="organization-title" {...form.register("role")} />}
        </Field>
        <Field label="Email" required error={errors.email?.message}>
          {(f) => <Input {...f} type="email" autoComplete="email" {...form.register("email")} />}
        </Field>
        <Field label="Phone" required error={errors.phone?.message}>
          {(f) => (
            <Controller
              control={form.control}
              name="phone"
              render={({ field }) => (
                <PhoneField value={field.value} onChange={field.onChange} onBlur={field.onBlur} field={f} />
              )}
            />
          )}
        </Field>
      </div>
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
  defaults: Partial<CourierConsent> | undefined;
  onBack?: () => void;
  onSave: SaveFn<CourierConsent>;
}) {
  const form = useForm<CourierConsent>({
    resolver: zodResolver(courierConsentSchema),
    defaultValues: {
      dataProcessing: defaults?.dataProcessing,
      accuracy: defaults?.accuracy,
      standards: defaults?.standards,
    } as CourierConsent,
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
              I agree that JMS may process the company&apos;s details and documents, and the contact person&apos;s
              details, to assess this application, as described in the{" "}
              <PolicyLink href="/legal/privacy">privacy policy</PolicyLink>.
            </ConsentItem>
          )}
        />
        <Controller
          control={form.control}
          name="accuracy"
          render={({ field }) => (
            <ConsentItem
              id="consent-accuracy"
              checked={field.value === true}
              onChange={field.onChange}
              error={errors.accuracy?.message}
            >
              I confirm I&apos;m authorised to apply for this company and that the information and documents are
              accurate.
            </ConsentItem>
          )}
        />
        <Controller
          control={form.control}
          name="standards"
          render={({ field }) => (
            <ConsentItem
              id="consent-standards"
              checked={field.value === true}
              onChange={field.onChange}
              error={errors.standards?.message}
            >
              The company will meet JMS partner standards: scanning at every handover, proof of delivery, and never
              carrying <PolicyLink href="/legal/prohibited-items">prohibited items</PolicyLink>. I accept the{" "}
              <PolicyLink href="/legal/terms">terms of service</PolicyLink>.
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
  hasDoc,
  organizationId,
  live,
  onEdit,
  onBack,
  onSubmitted,
}: {
  values: CourierDraftValues;
  cities: CityOption[];
  payout: VerifiedPayout | null;
  hasDoc: (k: KycKind) => boolean;
  organizationId: string | null;
  live: boolean;
  onEdit: (s: CourierStepId) => void;
  onBack?: () => void;
  onSubmitted: (to: string) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [serverMissing, setServerMissing] = React.useState<MissingItem[]>([]);
  const missingText = "Not added yet";
  const c = values.company ?? {};
  const a = values.areas ?? {};
  const f = values.fleet ?? {};
  const ct = values.contact ?? {};
  const cityName = (id: string) => cities.find((x) => x.id === id)?.name ?? id;
  const docKinds = (["operating_licence", "insurance_certificate"] as const).filter(hasDoc);
  const outstanding = mapMissing(
    courierOutstanding({ organizationId, values, documents: docKinds, payoutVerified: Boolean(payout), live }),
    COURIER_MISSING,
  );
  const consentOk = courierConsentSchema.safeParse(values.consent ?? {}).success;
  const fleetTotal = ["motorcycles", "vans", "trucks", "other"].reduce(
    (sum, k) => sum + (Number(f[k as keyof typeof f]) || 0),
    0,
  );

  const groups: ReviewGroup<CourierStepId>[] = [
    {
      step: "company",
      title: "Company",
      rows: [
        { label: "Name", value: c.name || missingText, ok: Boolean(c.name) },
        {
          label: "Registration",
          value: c.registrationNumber ? <span className="font-mono">{c.registrationNumber}</span> : missingText,
          ok: Boolean(c.registrationNumber),
        },
        { label: "Address", value: c.address || missingText, ok: Boolean(c.address) },
      ],
    },
    {
      step: "licence",
      title: "Documents",
      rows: [
        {
          label: "Operating licence",
          value: hasDoc("operating_licence") ? "Added" : missingText,
          ok: hasDoc("operating_licence"),
        },
        {
          label: "Insurance certificate",
          value: hasDoc("insurance_certificate") ? "Added" : "Optional, not added",
          ok: true,
        },
      ],
    },
    {
      step: "areas",
      title: "Coverage",
      rows: [
        {
          label: "Cities",
          value: a.serviceAreas?.length ? a.serviceAreas.map(cityName).join(", ") : missingText,
          ok: Boolean(a.serviceAreas?.length),
        },
        {
          label: "Routes",
          value: a.routes?.length
            ? a.routes
                .map((r) => `${cityName(r.originCityId)} → ${cityName(r.destinationCityId)} (${r.modes.join(", ")})`)
                .join("; ")
            : "None listed",
          ok: true,
        },
      ],
    },
    {
      step: "fleet",
      title: "Fleet",
      rows: [
        {
          label: "Vehicles",
          value: values.fleet ? `${fleetTotal} in total` : missingText,
          ok: courierFleetSchema.safeParse(values.fleet ?? {}).success,
        },
      ],
    },
    {
      step: "contact",
      title: "Contact",
      rows: [
        {
          label: "Contact person",
          value: ct.name ? `${ct.name} · ${ct.role ?? ""} · ${ct.email ?? ""} · ${ct.phone ?? ""}` : missingText,
          ok: courierContactSchema.safeParse(ct).success,
        },
      ],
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
      rows: [{ label: "Consent", value: consentOk ? "Given" : "Not given yet", ok: consentOk }],
    },
  ];

  const submit = async () => {
    setBusy(true);
    setMessage(null);
    setServerMissing([]);
    try {
      if (!live || !organizationId) {
        setMessage({
          tone: "info",
          text: "Applications open when JMS accounts go live. Your answers are saved on this device.",
        });
        return;
      }
      const res = await submitCourierApplication({ organizationId });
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
          When you submit, the application is locked while the JMS partner team reviews it. You&apos;ll be able to edit
          it again only if the team asks for changes. Nobody in your company can take JMS work until it&apos;s approved.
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
