"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  Clock,
  Mail,
  MapPin,
  MapPinned,
  Package,
  PackageSearch,
  Scale,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { formatKg, formatMoney } from "@/lib/pricing/engine";
import { formatTransit } from "@/lib/network/serviceability";
import { destinationChoices, originChoices, type QuoteFormOptions } from "@/lib/quotes/form-options";
import { quoteRequestSchema } from "@/lib/quotes/schema";
import { routeInterestSchema } from "@/lib/marketing/schemas";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { getQuickQuote, type QuoteActionResult } from "@/server/actions/quote";
import { registerRouteInterest } from "@/server/actions/marketing";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectBox } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FragileToggle } from "./fragile-toggle";
import { onPickedRoute } from "./pick-route";
import { useWords } from "@/components/marketing/words";

type FormIn = z.input<typeof quoteRequestSchema>;
type FormOut = z.output<typeof quoteRequestSchema>;

const control =
  "h-12 w-full rounded-xl border border-input bg-white px-3.5 text-[15px] text-slate-900 outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15 disabled:bg-slate-50 disabled:text-slate-400";

/**
 * Quote and track (home §5, /ship, /pricing, service pages): a white panel. Choose two
 * cities and a size, and the prices appear by themselves. With `intro` (home), the panel
 * sits beside it on a blue field and the prices take the intro's place, so nothing below
 * has to move.
 */
export function QuickQuote({ options, intro }: { options: QuoteFormOptions; intro?: React.ReactNode }) {
  const t = useWords();
  const quote = useQuote(options);
  const results = quote.result ? (
    <QuoteResults
      key={`${quote.result.req.originCityId}-${quote.result.req.destinationCityId}`}
      result={quote.result.data}
      req={quote.result.req}
      cityName={quote.cityName}
      onNotify={() => quote.setNotifyOpen(true)}
      dark={Boolean(intro)}
    />
  ) : null;
  const live = (
    <div ref={quote.resultRef} tabIndex={-1} aria-live="polite" className="outline-none">
      {results}
    </div>
  );
  const panel = (
    <Tabs defaultValue="quote" className="gap-0 rounded-[28px] bg-white p-5 text-slate-900 shadow-lift md:p-8">
      <TabsList className="mb-6 h-12 w-full rounded-full bg-slate-100 p-1 sm:w-fit">
        <TabsTrigger value="quote" className="h-10 flex-1 rounded-full px-6 text-sm font-semibold sm:flex-none">
          {t("Get a Quote")}
        </TabsTrigger>
        <TabsTrigger value="track" className="h-10 flex-1 rounded-full px-6 text-sm font-semibold sm:flex-none">
          {t("Track")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="quote" className="flex flex-col gap-6">
        <QuoteForm options={options} quote={quote} />
        {intro ? null : live}
      </TabsContent>
      <TabsContent value="track">
        <TrackForm />
      </TabsContent>
    </Tabs>
  );
  if (!intro) return panel;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <div className="min-w-0 max-lg:contents">
        <div className={cn(quote.result && "lg:hidden")}>{intro}</div>
        <div className="max-lg:order-last">{live}</div>
      </div>
      {panel}
    </div>
  );
}

/** Ready-made sizes: one tap instead of four measurements. The exact figures stay editable. */
const SIZES = [
  {
    id: "document",
    name: "Documents",
    weight: "0.5",
    box: ["32", "24", "2"],
    type: "document",
    icon: Mail,
    scale: "size-6",
  },
  {
    id: "small",
    name: "Small box",
    weight: "2",
    box: ["30", "20", "15"],
    type: "parcel",
    icon: Package,
    scale: "size-6",
  },
  {
    id: "medium",
    name: "Medium box",
    weight: "8",
    box: ["45", "35", "30"],
    type: "parcel",
    icon: Package,
    scale: "size-8",
  },
  {
    id: "large",
    name: "Large box",
    weight: "20",
    box: ["60", "50", "45"],
    type: "parcel",
    icon: Package,
    scale: "size-10",
  },
  {
    id: "pallet",
    name: "Pallet",
    weight: "150",
    box: ["120", "100", "110"],
    type: "bulk",
    icon: Boxes,
    scale: "size-10",
  },
] as const;
const DEFAULT_SIZE = SIZES[1];

type Quote = ReturnType<typeof useQuote>;

function useQuote(options: QuoteFormOptions) {
  const [result, setResult] = React.useState<{ data: QuoteActionResult; req: FormOut } | null>(null);
  const [notifyOpen, setNotifyOpen] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const resultRef = React.useRef<HTMLDivElement>(null);
  const latest = React.useRef(0);

  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(quoteRequestSchema),
    defaultValues: {
      // No home city: JMS is not tied to one location. Preselect only when there is a single choice.
      originCityId: options.originIds.length === 1 ? options.originIds[0]! : "",
      destinationCityId: "",
      weightKg: DEFAULT_SIZE.weight,
      lengthCm: DEFAULT_SIZE.box[0],
      widthCm: DEFAULT_SIZE.box[1],
      heightCm: DEFAULT_SIZE.box[2],
      parcelType: DEFAULT_SIZE.type,
    },
  });

  const price = React.useCallback(async (values: FormOut) => {
    const run = ++latest.current;
    setLoading(true);
    setFailed(false);
    try {
      const data = await getQuickQuote(values);
      // A slower answer to an older question must not replace a newer one.
      if (run === latest.current) setResult({ data, req: values });
    } catch {
      if (run === latest.current) setFailed(true);
    } finally {
      if (run === latest.current) setLoading(false);
    }
  }, []);

  // Prices follow the form: as soon as it is complete, and after every change.
  const { control: formControl, getValues } = form;
  const watched = useWatch({ control: formControl });
  const key = JSON.stringify(watched);
  React.useEffect(() => {
    const parsed = quoteRequestSchema.safeParse(getValues());
    if (!parsed.success) {
      latest.current++;
      setLoading(false);
      setResult(null);
      return;
    }
    const timer = setTimeout(() => void price(parsed.data), 300);
    return () => clearTimeout(timer);
  }, [key, getValues, price]);

  const cityName = (id: string) => options.cities.find((c) => c.id === id)?.name ?? id;
  return { form, result, loading, failed, price, resultRef, cityName, notifyOpen, setNotifyOpen };
}

function QuoteForm({ options, quote }: { options: QuoteFormOptions; quote: Quote }) {
  const t = useWords();
  const { form, cityName, notifyOpen, setNotifyOpen, resultRef, result, loading, failed } = quote;
  const { register, setValue, getValues, handleSubmit, formState } = form;
  const [originCityId, destinationCityId, parcelType, weightKg, lengthCm] = useWatch({
    control: form.control,
    name: ["originCityId", "destinationCityId", "parcelType", "weightKg", "lengthCm"],
  });
  const origins = originChoices(options).cities;
  const destinations = destinationChoices(options, originCityId || undefined).cities;
  const country = new Map(options.countries.map((c) => [c.code, c.name]));
  const describe = (c: (typeof origins)[number]) => [...new Set([c.region, country.get(c.countryCode)])].join(", ");
  const size = SIZES.find((s) => s.weight === String(weightKg) && s.box[0] === String(lengthCm));

  const pickSize = (s: (typeof SIZES)[number]) => {
    setValue("weightKg", s.weight);
    setValue("lengthCm", s.box[0]);
    setValue("widthCm", s.box[1]);
    setValue("heightCm", s.box[2]);
    setValue("parcelType", getValues("parcelType") === "fragile" && s.type === "parcel" ? "fragile" : s.type);
    form.clearErrors(["weightKg", "lengthCm", "widthCm", "heightCm"]);
  };
  const setOrigin = React.useCallback(
    (id: string) => {
      setValue("originCityId", id, { shouldValidate: true });
      // Only destinations this city can reach stay chosen (A5 rule 1).
      if (!(options.destinations[id] ?? []).includes(getValues("destinationCityId"))) setValue("destinationCityId", "");
    },
    [setValue, getValues, options],
  );
  const canSwap =
    Boolean(originCityId && destinationCityId) &&
    (options.destinations[destinationCityId] ?? []).includes(originCityId);

  // A connection chosen on one of the maps fills the form.
  React.useEffect(
    () =>
      onPickedRoute(({ from, to }) => {
        if (!options.destinations[from]?.includes(to)) return;
        setOrigin(from);
        setValue("destinationCityId", to, { shouldValidate: true });
      }),
    [options, setOrigin, setValue],
  );

  const err = (k: keyof FormIn) => formState.errors[k]?.message;
  if (origins.length === 0)
    return (
      <div className="flex flex-col items-start gap-4 py-4">
        <p className="font-display text-title font-extrabold tracking-[-0.03em]">{t("Tell us what you're sending.")}</p>
        <p className="max-w-[46ch] leading-relaxed text-slate-600">
          {t(
            "Online prices are being finalised. Send us the two cities, the size and the weight, and our team will reply with a price.",
          )}
        </p>
        <Button asChild size="lg" arrow>
          <Link href="/contact">{t("Ask for a price")}</Link>
        </Button>
      </div>
    );

  const best = result?.data.ok ? result.data.options : null;
  const days = best?.length
    ? formatTransit(Math.min(...best.map((o) => o.transitDaysMin)), Math.max(...best.map((o) => o.transitDaysMax)))
    : null;
  return (
    <>
      <form
        onSubmit={handleSubmit(async (values) => {
          await quote.price(values);
          requestAnimationFrame(() => resultRef.current?.focus());
        })}
        noValidate
        className="flex flex-col gap-6"
        aria-label="Get a quote"
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-2 gap-y-3 sm:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)]">
          <Field label={t("Pickup city")} error={err("originCityId")} required>
            {({ invalid: _invalid, ...p }) => (
              <Controller
                control={form.control}
                name="originCityId"
                render={({ field }) => (
                  <SelectBox
                    {...p}
                    name={field.name}
                    value={String(field.value ?? "")}
                    onValueChange={setOrigin}
                    onBlur={field.onBlur}
                    placeholder={t("From…")}
                    icon={<MapPin />}
                    options={origins.map((c) => ({ value: c.id, label: c.name, description: describe(c) }))}
                  />
                )}
              />
            )}
          </Field>
          <RouteBridge
            done={Boolean(originCityId && destinationCityId)}
            days={days}
            canSwap={canSwap}
            onSwap={() => {
              const [from, to] = [getValues("originCityId"), getValues("destinationCityId")];
              setValue("originCityId", to);
              setValue("destinationCityId", from);
            }}
          />
          <Field label={t("Destination city")} error={err("destinationCityId")} required>
            {({ invalid: _invalid, ...p }) => (
              <Controller
                control={form.control}
                name="destinationCityId"
                render={({ field }) => (
                  <SelectBox
                    {...p}
                    name={field.name}
                    value={String(field.value ?? "")}
                    onValueChange={(v) => setValue("destinationCityId", v, { shouldValidate: true })}
                    onBlur={field.onBlur}
                    placeholder={t("To…")}
                    disabled={!originCityId}
                    icon={<MapPinned />}
                    options={destinations.map((c) => ({ value: c.id, label: c.name, description: describe(c) }))}
                  />
                )}
              />
            )}
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("What are you sending?")}</legend>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-5">
            {SIZES.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={size?.id === s.id}
                  onClick={() => pickSize(s)}
                  className="col-span-2 flex h-[92px] flex-col items-center justify-end gap-2 rounded-2xl border border-slate-900/15 pb-2.5 text-sm font-medium text-slate-900 transition-[border-color,background-color,color] duration-200 outline-none hover:border-blue-700 focus-visible:ring-4 focus-visible:ring-blue-500/25 aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white nth-[n+4]:col-span-3 sm:col-span-1 sm:nth-[n+4]:col-span-1"
                >
                  <Icon aria-hidden strokeWidth={1.5} className={s.scale} />
                  {s.name}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["weightKg", "Weight (kg)"],
              ["lengthCm", "Length (cm)"],
              ["widthCm", "Width (cm)"],
              ["heightCm", "Height (cm)"],
            ] as const
          ).map(([name, label]) => (
            <Field key={name} label={label} error={err(name)} required>
              {({ invalid: _invalid, ...p }) => (
                <input {...p} {...register(name)} inputMode="decimal" className={cn(control, "tabular-nums")} />
              )}
            </Field>
          ))}
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-900/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col items-start gap-3">
            <FragileToggle
              checked={parcelType === "fragile"}
              disabled={size?.type === "document" || size?.type === "bulk"}
              onChange={(on) => setValue("parcelType", on ? "fragile" : (size?.type ?? "parcel"))}
            />
            <button
              type="button"
              onClick={() => setNotifyOpen((v) => !v)}
              aria-expanded={notifyOpen}
              className="w-fit rounded text-sm font-semibold text-blue-700 transition-colors outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {t("Don't see your city?")}
            </button>
          </div>
          <Button
            type="submit"
            size="lg"
            arrow
            loading={loading || formState.isSubmitting}
            className="w-full pl-7 max-sm:justify-between sm:w-auto"
          >
            {t("See prices")}
          </Button>
        </div>
        {failed ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {t("We couldn't reach the price service. Check your connection and press See prices again.")}
          </p>
        ) : null}
      </form>

      {notifyOpen ? (
        <NotifyMe defaultOrigin={originCityId ? cityName(originCityId) : ""} onClose={() => setNotifyOpen(false)} />
      ) : null}
    </>
  );
}

/** Between the two cities: a curve that fills once both are chosen, the time it takes, and a swap button. */
function RouteBridge({
  done,
  days,
  canSwap,
  onSwap,
}: {
  done: boolean;
  days: string | null;
  canSwap: boolean;
  onSwap: () => void;
}) {
  return (
    <div className="relative flex items-center justify-center sm:h-[72px] sm:self-end sm:pb-0">
      <svg
        aria-hidden
        viewBox="0 0 100 40"
        className="absolute inset-x-0 top-1 hidden w-full overflow-visible sm:block"
      >
        <path
          d="M2 34Q50 -8 98 34"
          fill="none"
          className="stroke-slate-400/60"
          strokeWidth="2"
          strokeDasharray="1 6"
          strokeLinecap="round"
        />
        <path
          d="M2 34Q50 -8 98 34"
          fill="none"
          pathLength={1}
          strokeDasharray="1 1"
          strokeLinecap="round"
          strokeWidth="3"
          className="stroke-blue-700 transition-[stroke-dashoffset] duration-700 ease-out-soft"
          style={{ strokeDashoffset: done ? 0 : 1.02 }}
        />
      </svg>
      <span
        aria-hidden
        className="absolute -top-3 hidden text-xs font-semibold whitespace-nowrap text-blue-700 sm:block"
      >
        {days}
      </span>
      <button
        type="button"
        onClick={onSwap}
        disabled={!canSwap}
        aria-label="Swap pickup and destination"
        className="relative grid size-10 place-items-center rounded-full border border-slate-900/15 bg-white text-blue-700 transition-[rotate,background-color,color] duration-300 outline-none hover:rotate-180 hover:bg-blue-700 hover:text-white focus-visible:ring-4 focus-visible:ring-blue-500/25 disabled:text-slate-400 disabled:hover:rotate-0 disabled:hover:bg-white sm:mt-7"
      >
        <ArrowLeftRight aria-hidden className="size-4 max-sm:rotate-90" />
      </button>
    </div>
  );
}

function QuoteResults({
  result,
  req,
  cityName,
  onNotify,
  dark,
}: {
  result: QuoteActionResult;
  req: FormOut;
  cityName: (id: string) => string;
  onNotify: () => void;
  /** On the blue field beside the panel. */
  dark: boolean;
}) {
  const t = useWords();
  const quiet = dark ? "text-white/85" : "text-slate-600";
  if (!result.ok) {
    if (result.reason === "invalid")
      return (
        <p className={cn("text-sm", dark ? "text-white" : "text-danger")}>
          {t("Check the highlighted fields and try again.")}
        </p>
      );
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="font-display text-title font-extrabold tracking-[-0.03em]">
          {t("We don't serve this route yet.")}
        </p>
        <p className={quiet}>{t("Leave your email and we'll tell you as soon as it opens.")}</p>
        <Button variant={dark ? "white" : "outline"} onClick={onNotify}>
          {t("Notify me when this route opens")}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <h3 className="font-display text-title font-extrabold tracking-[-0.03em]">
        {cityName(req.originCityId)} → {cityName(req.destinationCityId)}
        <span className="sr-only">: {result.options.length} service options</span>
      </h3>
      <ul className="flex flex-col">
        {result.options.map((o, i) => {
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
              className={cn("price-in border-t py-5", dark ? "border-white/25" : "border-slate-900/15")}
              style={{ ["--i" as string]: i }}
            >
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <div className="min-w-0">
                  <p className="text-lg font-semibold">{o.label}</p>
                  <p
                    className={cn(
                      "font-display text-[clamp(2.5rem,4.4vw,4rem)] leading-none font-extrabold tracking-[-0.05em] tabular-nums",
                      !dark && "text-blue-700",
                    )}
                  >
                    {formatMoney(o.breakdown.total, o.breakdown.currency)}
                  </p>
                </div>
                <Button
                  asChild
                  arrow
                  variant={dark ? "gold" : "primary"}
                  className="max-sm:w-full max-sm:justify-between"
                >
                  <Link href={`/ship?${params}`}>{t("Book this")}</Link>
                </Button>
              </div>
              <ul className={cn("mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px]", quiet)}>
                <li className="flex items-center gap-2">
                  <Clock aria-hidden className="size-4" />
                  {formatTransit(o.transitDaysMin, o.transitDaysMax)}
                  {result.international ? t(" plus customs clearance") : ""}
                </li>
                <li className="flex items-center gap-2">
                  <Scale aria-hidden className="size-4" />
                  Charged on {formatKg(o.breakdown.chargeableGrams)}
                </li>
                <li className="min-w-full sm:min-w-0">
                  <details className="group">
                    <summary className="cursor-pointer rounded font-medium transition-colors outline-none hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500">
                      {t("Price breakdown")}
                    </summary>
                    <dl className="mt-2 flex w-[min(320px,100%)] flex-col gap-1 text-sm">
                      {o.breakdown.lines.map((l) => (
                        <div key={l.code} className="flex justify-between gap-6">
                          <dt>{l.label}</dt>
                          <dd className="font-mono">{formatMoney(l.amount, o.breakdown.currency)}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              </ul>
            </li>
          );
        })}
      </ul>
      <p className={cn("text-xs leading-relaxed", quiet)}>
        {t(
          "Estimates for the size and weight you entered. The final price is confirmed when the parcel is weighed at the hub. Duties and taxes for international shipments are not included.",
        )}
      </p>
    </div>
  );
}

function NotifyMe({ defaultOrigin, onClose }: { defaultOrigin: string; onClose: () => void }) {
  const t = useWords();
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
        {t("Tell us where you need to ship. We'll email you when the route opens.")}
      </p>
      <Field label={t("From (city)")} error={errors.originCity} required>
        {({ invalid: _invalid, ...p }) => (
          <input {...p} name="originCity" defaultValue={defaultOrigin} className={control} />
        )}
      </Field>
      <Field label={t("To (city)")} error={errors.destinationCity} required>
        {({ invalid: _invalid, ...p }) => (
          <input {...p} name="destinationCity" placeholder={t("e.g. London")} className={control} />
        )}
      </Field>
      <Field label={t("Email")} error={errors.email} required>
        {({ invalid: _invalid, ...p }) => (
          <input {...p} name="email" type="email" autoComplete="email" className={control} />
        )}
      </Field>
      <input name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" defaultValue="" />
      <Button type="submit" loading={pending} className="md:mt-[26px]">
        {t("Notify me")}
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
  const t = useWords();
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
            {t("Tracking ID")}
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
            {error ?? t("Format: JMS-{origin}-{destination}-{6 digits}. Find it on your receipt, SMS or email.")}
          </p>
        </div>
        <Button type="submit" size="lg" className="h-14 md:mt-[26px]">
          <PackageSearch aria-hidden />
          {t("Track")}
        </Button>
      </form>
      {recent.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-slate-900">{t("Recently tracked on this device")}</p>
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
