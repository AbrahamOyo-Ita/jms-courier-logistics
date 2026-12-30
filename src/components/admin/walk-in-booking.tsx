"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";

import { Marks, TILE } from "@/components/admin/ticket-fields";
import { DutiesNotice } from "@/components/booking/duties-notice";
import { ShippingTicket } from "@/components/shipping/shipping-ticket";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { walkInQuoteSchema, walkInSchema, type WalkIn, type WalkInCity } from "@/lib/booking/walk-in";
import { sizeText, type HandlingMark, type Ticket } from "@/lib/labels/ticket";
import { TIER_META, type ServiceTier } from "@/lib/network/types";
import { COUNTER_METHOD_META, type CounterMethod } from "@/lib/payments/counter";
import { formatMoney } from "@/lib/pricing/engine";
import { cn } from "@/lib/utils";
import { bookWalkIn, priceWalkIn, type WalkInBooked } from "@/server/actions/admin-walk-in";

type Party = { name: string; phone: string; email: string; address: string; cityId: string };
type Parcel = Record<"pieces" | "weightKg" | "lengthCm" | "widthCm" | "heightCm" | "contents" | "value", string>;
/** What the inputs hold: text until the schema reads it. */
type Values = {
  from: Party;
  to: Party;
  parcels: Parcel[];
  method: CounterMethod;
  receipt: string;
  termsAccepted: boolean;
  dutiesAccepted: boolean;
};
type Form = UseFormReturn<Values, unknown, WalkIn>;

const NOBODY: Party = { name: "", phone: "", email: "", address: "", cityId: "" };
const PARCEL: Parcel = { pieces: "1", weightKg: "", lengthCm: "", widthCm: "", heightCm: "", contents: "", value: "" };
const MAX_PARCELS = 20;

const days = (min: number, max: number) =>
  min === max ? `${max} ${max === 1 ? "day" : "days"}` : `${min} to ${max} days`;

/** The ticket as far as it has been typed. */
function draft(v: Values, tier: ServiceTier | null, cities: WalkInCity[], marks: HandlingMark[]): Ticket {
  const n = (text: string) => Number(text) || 0;
  const party = (p: Party) => ({ ...p, city: cities.find((c) => c.id === p.cityId)?.name ?? "" });
  const sizes = new Set(
    v.parcels
      .map((p) => [n(p.lengthCm), n(p.widthCm), n(p.heightCm)] as const)
      .filter((sides) => sides.every(Boolean))
      .map(([l, w, h]) => sizeText(l * 10, w * 10, h * 10)),
  );
  return {
    trackingId: null,
    tier,
    pieces: v.parcels.reduce((sum, p) => sum + n(p.pieces), 0) || 1,
    from: party(v.from),
    to: party(v.to),
    weightKg: v.parcels.reduce((sum, p) => sum + n(p.weightKg) * (n(p.pieces) || 1), 0) || null,
    size: sizes.size > 1 ? "Mixed sizes" : ([...sizes][0] ?? null),
    reference: null,
    handover: "drop_off",
    marks,
  };
}

/** Asks for the price again shortly after the cities, sizes or contents change. */
function usePrice(v: Values) {
  const parsed = walkInQuoteSchema.safeParse({ fromCityId: v.from.cityId, toCityId: v.to.cityId, parcels: v.parcels });
  const key = parsed.success ? JSON.stringify(parsed.data) : null;
  const [answer, setAnswer] = React.useState<{ key: string; result: Awaited<ReturnType<typeof priceWalkIn>> }>();
  const [round, setRound] = React.useState(0);
  React.useEffect(() => {
    if (!key) return;
    let current = true;
    const wait = setTimeout(async () => {
      const result = await priceWalkIn(JSON.parse(key)).catch(() => ({
        ok: false as const,
        message: "Could not reach the server. Check the connection and try again.",
      }));
      if (current) setAnswer({ key, result });
    }, 500);
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [key, round]);
  return {
    price: key && answer?.key === key ? answer.result : null,
    loading: key !== null && answer?.key !== key,
    refresh: () => {
      setAnswer(undefined);
      setRound((n) => n + 1);
    },
  };
}

/**
 * Books a customer who is standing at the counter: their details, the price JMS has published
 * for the route, and the payment staff have just taken. Booking gives the parcel its tracking
 * ID, and `onBooked` receives the finished ticket.
 */
export function WalkInBooking({
  cities,
  routes,
  origins,
  methods,
  onBooked,
}: {
  cities: WalkInCity[];
  routes: { originCityId: string; destinationCityId: string }[];
  /** The cities this staff member may book from. */
  origins: string[];
  methods: CounterMethod[];
  onBooked: (booking: WalkInBooked, marks: HandlingMark[]) => void;
}) {
  const schema = React.useMemo(() => walkInSchema(cities), [cities]);
  const empty: Values = {
    // Most staff serve one city.
    from: { ...NOBODY, cityId: origins.length === 1 ? origins[0]! : "" },
    to: NOBODY,
    parcels: [PARCEL],
    method: methods[0] ?? "cash",
    receipt: "",
    termsAccepted: false,
    dutiesAccepted: false,
  };
  const form = useForm<Values, unknown, WalkIn>({
    resolver: zodResolver(schema) as never,
    mode: "onTouched",
    defaultValues: empty,
  });
  const values = useWatch({ control: form.control }) as Values;
  const parcels = useFieldArray({ control: form.control, name: "parcels" });
  const { price, loading, refresh } = usePrice(values);

  const [picked, setPicked] = React.useState<ServiceTier | null>(null);
  const [marks, setMarks] = React.useState<HandlingMark[]>([]);
  const [problem, setProblem] = React.useState<string>();
  const [booking, startBooking] = React.useTransition();
  // One number for each customer, so pressing twice or trying again never books twice.
  const requestId = React.useRef<string>(undefined);

  const options = price?.ok ? price.options : [];
  const chosen = options.find((o) => o.tier === picked) ?? options[0];
  const international = price?.ok === true && price.international;
  const receipt = COUNTER_METHOD_META[values.method].receipt;
  const currency = cities.find((c) => c.id === values.from.cityId)?.countryCode === "GH" ? "GHS" : "NGN";

  const submit = form.handleSubmit(
    () => {
      if (!chosen) return setProblem("Wait for the price, then book.");
      if (international && !values.dutiesAccepted)
        return setProblem("The customer has to accept the duties and taxes notice first.");
      setProblem(undefined);
      requestId.current ??= crypto.randomUUID();
      startBooking(async () => {
        const result = await bookWalkIn({
          requestId: requestId.current,
          tier: chosen.tier,
          amountMinor: chosen.amountMinor,
          form: form.getValues(),
        }).catch(() => ({
          ok: false as const,
          message: "Could not reach the server. Press the button again: it never books or charges twice.",
        }));
        if (!result.ok) {
          setProblem(result.message);
          refresh();
          return;
        }
        requestId.current = undefined;
        form.reset(empty);
        setPicked(null);
        setMarks([]);
        onBooked(result, marks);
      });
    },
    () => setProblem("Some details are missing. They are marked above."),
  );

  const cityOptions = (allowed: (id: string) => boolean) =>
    cities
      .filter((c) => allowed(c.id))
      .map((c) => ({ value: c.id, label: c.name }))
      .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section aria-label="Walk-in booking" className="rounded-3xl border bg-card p-5 sm:p-6">
        <form noValidate onSubmit={submit} className="grid gap-7">
          <PartyFields
            form={form}
            who="from"
            title="Sender"
            cities={cityOptions((id) => origins.includes(id))}
            onCity={() => form.setValue("to.cityId", "")}
          />
          <PartyFields
            form={form}
            who="to"
            title="Receiver"
            cities={cityOptions((id) =>
              routes.some((r) => r.originCityId === values.from.cityId && r.destinationCityId === id),
            )}
            cityHint={values.from.cityId ? undefined : "Choose the sender's city first."}
          />

          <fieldset className="grid gap-4">
            <legend className="mb-3 font-display text-lg font-bold">What they are sending</legend>
            {parcels.fields.map((field, i) => (
              <ParcelFields
                key={field.id}
                form={form}
                index={i}
                currency={currency}
                onRemove={parcels.fields.length > 1 ? () => parcels.remove(i) : undefined}
              />
            ))}
            {parcels.fields.length < MAX_PARCELS ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => parcels.append(PARCEL)}
                className="justify-self-start"
              >
                <Plus aria-hidden className="size-4" /> Add a different parcel
              </Button>
            ) : null}
          </fieldset>

          <Marks value={marks} onChange={setMarks} />

          <fieldset aria-busy={loading}>
            <legend className="mb-3 font-display text-lg font-bold">Service and price</legend>
            {options.length ? (
              <div className="grid gap-2">
                {options.map((o) => (
                  <button
                    key={o.tier}
                    type="button"
                    aria-pressed={o === chosen}
                    onClick={() => setPicked(o.tier)}
                    className={cn(TILE, "justify-between px-4 py-3 text-left")}
                  >
                    <span>
                      <span className="block font-semibold">{TIER_META[o.tier].label}</span>
                      <span className="block text-xs opacity-80">{days(o.daysMin, o.daysMax)}</span>
                    </span>
                    <span className="font-mono text-base font-semibold">{formatMoney(o.amountMinor, o.currency)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p
                role="status"
                className="flex items-center gap-2 rounded-2xl bg-muted p-4 text-sm text-muted-foreground"
              >
                {loading ? <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" /> : null}
                {loading
                  ? "Getting the price…"
                  : price && !price.ok
                    ? price.message
                    : "The price appears once you have both cities, the weight and the size."}
              </p>
            )}
          </fieldset>

          {price?.ok && price.needsIdentity ? (
            <p className="rounded-2xl border border-warning/40 bg-gold-100 p-4 text-sm text-navy-950">
              A shipment abroad of this value needs an identity check. The customer verifies their ID in their own JMS
              account under{" "}
              <Link href="/app/identity" className="font-semibold underline">
                Identity check
              </Link>{" "}
              and books there.
            </p>
          ) : null}
          {international && price?.ok ? (
            <Controller
              control={form.control}
              name="dutiesAccepted"
              render={({ field }) => (
                <DutiesNotice
                  payer={price.dutiesPayer}
                  declaredMinor={price.declaredMinor}
                  currency={currency}
                  accepted={field.value}
                  onAcceptedChange={field.onChange}
                />
              )}
            />
          ) : null}

          <fieldset className="grid gap-4">
            <legend className="mb-3 font-display text-lg font-bold">Payment</legend>
            <Controller
              control={form.control}
              name="method"
              render={({ field }) => (
                <div role="group" aria-label="How the customer paid" className="grid gap-2 sm:grid-cols-3">
                  {methods.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={field.value === m}
                      onClick={() => {
                        field.onChange(m);
                        form.setValue("receipt", "");
                        form.clearErrors("receipt");
                      }}
                      className={TILE}
                    >
                      {COUNTER_METHOD_META[m].label}
                    </button>
                  ))}
                </div>
              )}
            />
            {receipt ? (
              <Field label={receipt.label} hint={receipt.hint} required error={form.formState.errors.receipt?.message}>
                {({ invalid: _invalid, ...p }) => (
                  <Input
                    {...p}
                    {...form.register("receipt")}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={64}
                    className="font-mono"
                  />
                )}
              </Field>
            ) : null}
            <Controller
              control={form.control}
              name="termsAccepted"
              render={({ field, fieldState }) => (
                <div>
                  <label className="flex items-start gap-3 text-sm">
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(on) => field.onChange(on === true)}
                      onBlur={field.onBlur}
                      aria-invalid={fieldState.invalid || undefined}
                      className="mt-0.5"
                    />
                    <span>
                      The customer accepts the{" "}
                      <Link
                        href="/legal/terms"
                        target="_blank"
                        className="font-semibold text-blue-700 underline dark:text-highlight"
                      >
                        JMS shipping terms
                      </Link>{" "}
                      and says the contents are as described.
                    </span>
                  </label>
                  <p aria-live="polite" className="mt-1.5 text-xs font-medium text-danger dark:text-[#f8a3a3]">
                    {fieldState.error?.message}
                  </p>
                </div>
              )}
            />
          </fieldset>

          <div className="grid gap-3 border-t pt-6">
            {chosen ? (
              <p className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-muted-foreground">To collect</span>
                <span className="font-mono text-2xl font-bold">{formatMoney(chosen.amountMinor, chosen.currency)}</span>
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              disabled={booking || methods.length === 0 || (price?.ok && price.needsIdentity)}
            >
              {booking ? "Booking…" : "Payment received, book it"}
            </Button>
            <p role="alert" className="text-sm font-medium text-danger empty:hidden dark:text-[#f8a3a3]">
              {problem}
            </p>
          </div>
        </form>
      </section>

      <section aria-label="Their ticket" className="lg:sticky lg:top-24">
        <ShippingTicket
          ticket={draft(values, chosen?.tier ?? null, cities, marks)}
          qr={null}
          className="[--ticket-behind:var(--background)]"
        />
        <p className="mt-4 text-sm text-muted-foreground">
          The tracking ID, barcode and QR code are added when you book. Then it is ready to print.
        </p>
      </section>
    </div>
  );
}

function PartyFields({
  form,
  who,
  title,
  cities,
  cityHint,
  onCity,
}: {
  form: Form;
  who: "from" | "to";
  title: string;
  cities: { value: string; label: string }[];
  cityHint?: string;
  onCity?: () => void;
}) {
  const wrong = form.formState.errors[who];
  const text = (name: "name" | "phone" | "email" | "address", label: string, props: React.ComponentProps<"input">) => (
    <Field
      label={label}
      required={name !== "email"}
      hint={name === "email" ? "Optional, for email updates" : undefined}
      error={wrong?.[name]?.message}
    >
      {({ invalid: _invalid, ...p }) => (
        <Input {...p} {...form.register(`${who}.${name}`)} autoComplete="off" {...props} />
      )}
    </Field>
  );
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-3 font-display text-lg font-bold">{title}</legend>
      {text("name", "Name", { maxLength: 120 })}
      {text("phone", "Phone", { type: "tel", maxLength: 24 })}
      <Field label="City" required hint={cityHint} error={wrong?.cityId?.message}>
        {({ invalid: _invalid, ...p }) => (
          <Controller
            control={form.control}
            name={`${who}.cityId`}
            render={({ field }) => (
              <SelectBox
                {...p}
                value={field.value}
                onValueChange={(id) => {
                  field.onChange(id);
                  onCity?.();
                }}
                onBlur={field.onBlur}
                disabled={!cities.length}
                placeholder="Choose a city"
                options={cities}
              />
            )}
          />
        )}
      </Field>
      {text("email", "Email", { type: "email", maxLength: 200 })}
      <div className="sm:col-span-2">{text("address", "Address", { maxLength: 200 })}</div>
    </fieldset>
  );
}

function ParcelFields({
  form,
  index,
  currency,
  onRemove,
}: {
  form: Form;
  index: number;
  currency: "NGN" | "GHS";
  onRemove?: () => void;
}) {
  const wrong = form.formState.errors.parcels?.[index];
  const input = (name: keyof Parcel, label: string, props: React.ComponentProps<"input">, hint?: string) => (
    <Field label={label} required hint={hint} error={wrong?.[name]?.message}>
      {({ invalid: _invalid, ...p }) => (
        <Input {...p} {...form.register(`parcels.${index}.${name}`)} autoComplete="off" {...props} />
      )}
    </Field>
  );
  const number = { inputMode: "decimal", maxLength: 7 } as const;
  return (
    <div
      role="group"
      aria-label={`Parcel ${index + 1}`}
      className={cn("grid gap-4", onRemove && "rounded-2xl border p-4")}
    >
      {onRemove ? (
        <div className="flex items-center justify-between">
          <p className="font-semibold">Parcel {index + 1}</p>
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <Trash2 aria-hidden className="size-4" /> Remove
          </Button>
        </div>
      ) : null}
      {input("contents", "What is inside", { maxLength: 500, placeholder: "Two cotton dresses" })}
      <div className="grid grid-cols-2 gap-4">
        {input("pieces", "Pieces", { inputMode: "numeric", maxLength: 4 })}
        {input("value", `Worth, each (${currency})`, { inputMode: "decimal", maxLength: 14 })}
      </div>
      <p className="-mb-2 text-sm text-muted-foreground">Weight and size of one piece</p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {input("weightKg", "Weight (kg)", number)}
        {input("lengthCm", "Length (cm)", number)}
        {input("widthCm", "Width (cm)", number)}
        {input("heightCm", "Height (cm)", number)}
      </div>
    </div>
  );
}
