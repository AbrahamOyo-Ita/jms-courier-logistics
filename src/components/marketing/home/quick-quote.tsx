"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Clock, Globe2, MapPin, MapPinned, Package, PackageSearch, Scale, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatKg, formatMoney } from "@/lib/pricing/engine";
import { formatTransit } from "@/lib/network/serviceability";
import { destinationChoices, originChoices, type QuoteFormOptions } from "@/lib/quotes/form-options";
import { PARCEL_TYPE_LABELS, PARCEL_TYPES, quoteRequestSchema } from "@/lib/quotes/schema";
import { routeInterestSchema } from "@/lib/marketing/schemas";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { getQuickQuote, type QuoteActionResult } from "@/server/actions/quote";
import { registerRouteInterest } from "@/server/actions/marketing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectBox } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const formSchema = quoteRequestSchema.safeExtend({
  originCountry: z.string().min(1, "Choose a country"),
  destinationCountry: z.string().min(1, "Choose a country"),
});
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

const control =
  "h-12 w-full rounded-xl border border-input bg-white px-3.5 text-[15px] text-slate-900 outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15 disabled:bg-slate-50 disabled:text-slate-400";

/** Home §5: quote (serviceable routes only) and track. */
export function QuickQuote({ options }: { options: QuoteFormOptions }) {
  return (
    <Tabs defaultValue="quote" className="gap-0">
      <TabsList className="mb-6 h-12 w-full rounded-full bg-slate-100 p-1 sm:w-fit">
        <TabsTrigger value="quote" className="h-10 flex-1 rounded-full px-6 text-sm font-semibold sm:flex-none">
          Get a Quote
        </TabsTrigger>
        <TabsTrigger value="track" className="h-10 flex-1 rounded-full px-6 text-sm font-semibold sm:flex-none">
          Track
        </TabsTrigger>
      </TabsList>
      <TabsContent value="quote">
        <QuoteForm options={options} />
      </TabsContent>
      <TabsContent value="track">
        <TrackForm />
      </TabsContent>
    </Tabs>
  );
}

function QuoteForm({ options }: { options: QuoteFormOptions }) {
  const [result, setResult] = React.useState<{ data: QuoteActionResult; req: FormOut } | null>(null);
  const [notifyOpen, setNotifyOpen] = React.useState(false);
  const resultRef = React.useRef<HTMLDivElement>(null);

  // No home city: JMS is not tied to one location. Preselect only when there is a single choice.
  const defaultOrigin = options.originIds.length === 1 ? options.originIds[0]! : "";
  const originCountries = [
    ...new Set(options.cities.filter((c) => options.originIds.includes(c.id)).map((c) => c.countryCode)),
  ];
  const defaultCountry =
    options.cities.find((c) => c.id === defaultOrigin)?.countryCode ??
    (originCountries.length === 1 ? originCountries[0]! : "");
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      originCountry: defaultCountry,
      originCityId: defaultOrigin,
      destinationCountry: "",
      destinationCityId: "",
      weightKg: "",
      lengthCm: "",
      widthCm: "",
      heightCm: "",
      parcelType: "parcel",
    },
  });
  const { register, setValue, handleSubmit, formState } = form;
  const [originCountry, originCityId, destinationCountry] = useWatch({
    control: form.control,
    name: ["originCountry", "originCityId", "destinationCountry"],
  });

  const origins = originChoices(options, originCountry || undefined);
  const dests = destinationChoices(options, originCityId || undefined, destinationCountry || undefined);
  const destCountries = destinationChoices(options, originCityId || undefined).countries;
  const cityName = (id: string) => options.cities.find((c) => c.id === id)?.name ?? id;

  // Keep the dependent selects valid when a parent choice changes.
  React.useEffect(() => {
    if (originCityId && !origins.cities.some((c) => c.id === originCityId)) setValue("originCityId", "");
  }, [originCountry]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (destinationCountry && !destCountries.some((c) => c.code === destinationCountry)) {
      setValue("destinationCountry", destCountries.length === 1 ? destCountries[0]!.code : "");
    } else if (!destinationCountry && destCountries.length === 1) {
      setValue("destinationCountry", destCountries[0]!.code);
    }
    setValue("destinationCityId", "");
    setResult(null);
  }, [originCityId]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit(async (values) => {
    const { originCountry: _o, destinationCountry: _d, ...req } = values;
    const data = await getQuickQuote(req);
    setResult({ data, req: values });
    requestAnimationFrame(() => resultRef.current?.focus());
  });

  const err = (k: keyof FormIn) => formState.errors[k]?.message;

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={onSubmit}
        noValidate
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        aria-label="Get a quote"
      >
        <Field label="Pickup country" error={err("originCountry")} required>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="originCountry"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={String(field.value ?? "")}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Choose…"
                  icon={<Globe2 />}
                  options={origins.countries.map((c) => ({ value: c.code, label: c.name }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Pickup city" error={err("originCityId")} required>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="originCityId"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={String(field.value ?? "")}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Choose…"
                  disabled={!originCountry}
                  icon={<MapPin />}
                  options={origins.cities.map((c) => ({ value: c.id, label: c.name, description: c.region }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Destination country" error={err("destinationCountry")} required>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="destinationCountry"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={String(field.value ?? "")}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Choose…"
                  disabled={!originCityId}
                  icon={<Globe2 />}
                  options={destCountries.map((c) => ({ value: c.code, label: c.name }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Destination city" error={err("destinationCityId")} required>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="destinationCityId"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={String(field.value ?? "")}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Choose…"
                  disabled={!destinationCountry}
                  icon={<MapPinned />}
                  options={dests.cities.map((c) => ({ value: c.id, label: c.name, description: c.region }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Weight (kg)" error={err("weightKg")} required>
          {({ invalid: _invalid, ...p }) => (
            <input {...p} {...register("weightKg")} inputMode="decimal" placeholder="2.5" className={control} />
          )}
        </Field>
        <div className="grid grid-cols-3 gap-2 md:col-span-1 xl:col-span-2">
          {(
            [
              ["lengthCm", "Length (cm)", "30"],
              ["widthCm", "Width (cm)", "20"],
              ["heightCm", "Height (cm)", "15"],
            ] as const
          ).map(([name, label, ph]) => (
            <Field key={name} label={label} error={err(name)} required>
              {({ invalid: _invalid, ...p }) => (
                <input {...p} {...register(name)} inputMode="decimal" placeholder={ph} className={control} />
              )}
            </Field>
          ))}
        </div>
        <Field label="Parcel type" error={err("parcelType")} required>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={form.control}
              name="parcelType"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  name={field.name}
                  value={String(field.value ?? "")}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Choose…"
                  icon={<Package />}
                  options={PARCEL_TYPES.map((t) => ({ value: t, label: PARCEL_TYPE_LABELS[t] }))}
                />
              )}
            />
          )}
        </Field>
        <div className="flex flex-col gap-3 md:col-span-2 md:flex-row md:items-center md:justify-between xl:col-span-4">
          <button
            type="button"
            onClick={() => setNotifyOpen((v) => !v)}
            aria-expanded={notifyOpen}
            className="w-fit text-sm font-semibold text-blue-700 underline-offset-4 hover:underline"
          >
            Don&apos;t see your city?
          </button>
          <Button type="submit" size="lg" arrow loading={formState.isSubmitting} className="w-full md:w-auto">
            See prices
          </Button>
        </div>
      </form>

      {notifyOpen ? (
        <NotifyMe defaultOrigin={originCityId ? cityName(originCityId) : ""} onClose={() => setNotifyOpen(false)} />
      ) : null}

      <div ref={resultRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {result ? (
          <QuoteResults
            result={result.data}
            req={result.req}
            cityName={cityName}
            onNotify={() => setNotifyOpen(true)}
          />
        ) : null}
      </div>
    </div>
  );
}

function QuoteResults({
  result,
  req,
  cityName,
  onNotify,
}: {
  result: QuoteActionResult;
  req: FormOut;
  cityName: (id: string) => string;
  onNotify: () => void;
}) {
  if (!result.ok) {
    if (result.reason === "invalid")
      return <p className="text-sm text-danger">Check the highlighted fields and try again.</p>;
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-slate-400 bg-slate-50 p-5">
        <p className="font-semibold text-slate-900">We don&apos;t serve this route yet.</p>
        <p className="text-sm text-slate-600">Leave your email and we&apos;ll tell you as soon as it opens.</p>
        <Button variant="outline" size="sm" onClick={onNotify}>
          Notify me when this route opens
        </Button>
      </div>
    );
  }
  const anyPlaceholder = result.options.some((o) => o.placeholder);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-slate-900">
          {cityName(req.originCityId)} → {cityName(req.destinationCityId)}
          <span className="sr-only">: {result.options.length} service options</span>
        </h3>
        {anyPlaceholder ? <Badge variant="placeholder">[PLACEHOLDER rates: awaiting JMS rate cards]</Badge> : null}
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {result.options.map((o) => {
          const params = new URLSearchParams({
            from: req.originCityId,
            to: req.destinationCityId,
            tier: o.tier,
            w: String(req.weightKg),
            l: String(req.lengthCm),
            wd: String(req.widthCm),
            h: String(req.heightCm),
            type: req.parcelType,
          });
          return (
            <li
              key={o.routeId}
              className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold text-slate-900">{o.label}</p>
                  <p className="text-sm text-slate-600">{o.description}</p>
                </div>
              </div>
              <p className="font-mono text-2xl font-semibold text-blue-700">
                {formatMoney(o.breakdown.total, o.breakdown.currency)}
              </p>
              <ul className="flex flex-col gap-1.5 text-sm text-slate-600">
                <li className="flex items-center gap-2">
                  <Clock aria-hidden className="size-4 text-blue-700" />
                  {formatTransit(o.transitDaysMin, o.transitDaysMax)}
                  {result.international ? " plus customs clearance" : ""}
                </li>
                <li className="flex items-center gap-2">
                  <Scale aria-hidden className="size-4 text-blue-700" />
                  Charged on {formatKg(o.breakdown.chargeableGrams)}
                </li>
              </ul>
              <details className="group text-sm">
                <summary className="cursor-pointer font-medium text-slate-900 marker:text-slate-400">
                  Price breakdown
                </summary>
                <dl className="mt-2 flex flex-col gap-1">
                  {o.breakdown.lines.map((l) => (
                    <div key={l.code} className="flex justify-between gap-3">
                      <dt className="text-slate-600">{l.label}</dt>
                      <dd className="font-mono text-slate-900">{formatMoney(l.amount, o.breakdown.currency)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              <Button asChild arrow className="mt-auto w-full justify-between">
                <Link href={`/ship?${params}`}>Book this</Link>
              </Button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-slate-600">
        Estimates for the size and weight you entered. The final price is confirmed when the parcel is weighed at the
        hub. Duties and taxes for international shipments are not included.
      </p>
    </div>
  );
}

function NotifyMe({ defaultOrigin, onClose }: { defaultOrigin: string; onClose: () => void }) {
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string | undefined>>({});
  return (
    <form
      noValidate
      aria-label="Notify me when a route opens"
      className="relative grid gap-4 rounded-2xl bg-slate-50 p-5 md:grid-cols-[1fr_1fr_1.3fr_auto] md:items-start"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = routeInterestSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
        if (!parsed.success) {
          setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
          return;
        }
        setErrors({});
        const form = e.currentTarget;
        start(async () => {
          const res = await registerRouteInterest(parsed.data);
          if (res.status === "ok") form.reset();
          if (res.status === "invalid") {
            setErrors(Object.fromEntries(Object.entries(res.fieldErrors).map(([k, v]) => [k, v?.[0]])));
            return;
          }
          setMessage({ ok: res.status === "ok", text: res.message });
        });
      }}
    >
      <p className="font-semibold text-slate-900 md:col-span-4">
        Tell us where you need to ship. We&apos;ll email you when the route opens.
      </p>
      <Field label="From (city)" error={errors.originCity} required>
        {({ invalid: _invalid, ...p }) => (
          <input {...p} name="originCity" defaultValue={defaultOrigin} className={control} />
        )}
      </Field>
      <Field label="To (city)" error={errors.destinationCity} required>
        {({ invalid: _invalid, ...p }) => (
          <input {...p} name="destinationCity" placeholder="e.g. London" className={control} />
        )}
      </Field>
      <Field label="Email" error={errors.email} required>
        {({ invalid: _invalid, ...p }) => (
          <input {...p} name="email" type="email" autoComplete="email" className={control} />
        )}
      </Field>
      <input name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" defaultValue="" />
      <Button type="submit" loading={pending} className="md:mt-[26px]">
        Notify me
      </Button>
      <p
        aria-live="polite"
        className={cn("text-sm md:col-span-4", message?.ok ? "text-[#0f6b32]" : "text-danger", !message && "sr-only")}
      >
        {message?.text ?? ""}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-3 right-3 grid size-9 place-items-center rounded-full text-slate-600 hover:bg-white"
      >
        <X aria-hidden className="size-4" />
      </button>
    </form>
  );
}

const RECENT_KEY = "jms.recentTracking";

function TrackForm() {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [recent, setRecent] = React.useState<string[]>([]);
  const id = React.useId();

  React.useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      if (Array.isArray(raw))
        setRecent(raw.filter((v): v is string => typeof v === "string" && !!normaliseTrackingId(v)).slice(0, 5));
    } catch {
      // Ignore corrupt storage.
    }
  }, []);

  const track = (tid: string) => {
    const next = [tid, ...recent.filter((r) => r !== tid)].slice(0, 5);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Private mode: tracking still works without history.
    }
    router.push(`/track/${tid}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <form
        noValidate
        className="flex flex-col gap-3 md:flex-row md:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          const tid = normaliseTrackingId(String(new FormData(e.currentTarget).get("trackingId") ?? ""));
          if (!tid) {
            setError("That doesn't look like a JMS tracking ID. It should look like JMS-NG-NG-000431.");
            return;
          }
          setError(null);
          track(tid);
        }}
      >
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-medium">
            Tracking ID
          </label>
          <input
            id={id}
            name="trackingId"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="JMS-NG-NG-000431"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-hint`}
            className={cn(control, "h-14 font-mono text-base uppercase")}
          />
          <p
            id={`${id}-hint`}
            aria-live="polite"
            className={cn("text-xs", error ? "font-medium text-danger" : "text-slate-600")}
          >
            {error ?? "Format: JMS-{origin}-{destination}-{6 digits}. Find it on your receipt, SMS or email."}
          </p>
        </div>
        <Button type="submit" size="lg" className="h-14 md:mt-[26px]">
          <PackageSearch aria-hidden />
          Track
        </Button>
      </form>
      {recent.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-slate-900">Recently tracked on this device</p>
          <ul className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <li key={r}>
                <button
                  type="button"
                  onClick={() => track(r)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-100 bg-slate-50 px-4 font-mono text-sm text-slate-900 hover:border-blue-500"
                >
                  {r}
                  <ArrowRight aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
