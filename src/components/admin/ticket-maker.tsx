"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Printer, ScanLine } from "lucide-react";
import { Controller, useForm, useWatch, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";

import { Marks, TILE } from "@/components/admin/ticket-fields";
import { WalkInBooking } from "@/components/admin/walk-in-booking";
import { ShippingTicket } from "@/components/shipping/shipping-ticket";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  handTicketSchema,
  MAX_PIECE_LABELS,
  sizeText,
  type HandlingMark,
  type HandTicket,
  type LabelRequest,
  type Ticket,
} from "@/lib/labels/ticket";
import { SERVICE_TIERS, TIER_META } from "@/lib/network/types";
import { COUNTER_METHOD_META, COUNTER_METHODS, type CounterMethod } from "@/lib/payments/counter";
import { formatMoney } from "@/lib/pricing/engine";
import { cn } from "@/lib/utils";
import { findTicket } from "@/server/actions/admin-labels";
import type { WalkInBooked } from "@/server/actions/admin-walk-in";

/** What the inputs hold: text until the schema turns it into numbers. */
type Values = {
  tier: HandTicket["tier"];
  from: HandTicket["from"];
  to: HandTicket["to"];
  pieces: string;
  weightKg: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  reference: string;
  handover: HandTicket["handover"];
  marks: HandlingMark[];
};

const NOBODY = { name: "", phone: "", address: "", city: "" };
const EMPTY: Values = {
  tier: "standard",
  from: NOBODY,
  to: NOBODY,
  pieces: "1",
  weightKg: "",
  lengthCm: "",
  widthCm: "",
  heightCm: "",
  reference: "",
  handover: "pickup",
  marks: [],
};

const BLANK: Ticket = {
  trackingId: null,
  tier: null,
  pieces: 1,
  from: { city: "", name: "" },
  to: { city: "", name: "" },
  weightKg: null,
  size: null,
  reference: null,
  handover: null,
  marks: [],
};

/** The ticket as far as it has been typed. */
function draft(v: Values): Ticket {
  const n = (text: string) => Number(text) || 0;
  const sides = [n(v.lengthCm), n(v.widthCm), n(v.heightCm)] as const;
  return {
    trackingId: null,
    tier: v.tier,
    pieces: n(v.pieces) || 1,
    from: v.from,
    to: v.to,
    weightKg: n(v.weightKg) || null,
    size: sides.every(Boolean) ? sizeText(sides[0] * 10, sides[1] * 10, sides[2] * 10) : null,
    reference: v.reference || null,
    handover: v.handover,
    marks: v.marks,
  };
}

type Source = "walk_in" | LabelRequest["source"];
const SOURCES: { id: Source; label: string }[] = [
  { id: "walk_in", label: "Book a walk-in" },
  { id: "booking", label: "Use a tracking ID" },
  { id: "hand", label: "Fill in by hand" },
];

/**
 * Makes the JMS shipping ticket. Staff book a customer at the counter, open a booking by its
 * tracking ID, or fill one in by hand, and watch the ticket take shape beside the form.
 * Tracking IDs are only ever given by a booking, so a typed ticket has a line to write one on.
 */
export function TicketMaker({
  cities,
  walkIn,
}: {
  cities: string[];
  walkIn: Omit<React.ComponentProps<typeof WalkInBooking>, "onBooked" | "methods"> & {
    /** null: the database does not have walk-in booking yet. */
    methods: CounterMethod[] | null;
  };
}) {
  const [source, setSource] = React.useState<Source>("walk_in");
  const [justBooked, setJustBooked] = React.useState<WalkInBooked | null>(null);
  const [perPiece, setPerPiece] = React.useState(false);

  const form = useForm<Values, unknown, HandTicket>({
    resolver: zodResolver(handTicketSchema) as never,
    mode: "onTouched",
    defaultValues: EMPTY,
  });
  const values = useWatch({ control: form.control }) as Values;

  const [query, setQuery] = React.useState("");
  const [booking, setBooking] = React.useState<{ ticket: Ticket; qr: string } | null>(null);
  const [marks, setMarks] = React.useState<HandlingMark[]>([]);
  const [problem, setProblem] = React.useState<string>();
  const [searching, startSearch] = React.useTransition();

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    startSearch(async () => {
      const result = await findTicket(query).catch(() => null);
      setBooking(result?.ok ? result : null);
      setMarks([]);
      setJustBooked(null);
      setProblem(result?.ok ? undefined : (result?.message ?? "Could not reach the server. Try again."));
    });
  };

  // The new booking opens in the next tab, ready to print.
  const booked = (made: WalkInBooked, chosenMarks: HandlingMark[]) => {
    setBooking(made);
    setMarks(chosenMarks);
    setQuery(made.trackingId);
    setProblem(undefined);
    setPerPiece(false);
    setJustBooked(made);
    setSource("booking");
    window.scrollTo({ top: 0 });
  };

  // A real form post into a new tab: the browser's PDF viewer does the printing.
  const post = React.useRef<HTMLFormElement>(null);
  const print = (request: LabelRequest) => {
    const target = post.current;
    if (!target) return;
    (target.elements.namedItem("request") as HTMLInputElement).value = JSON.stringify(request);
    target.submit();
  };

  const byHand = source === "hand";
  const ticket = byHand ? draft(values) : booking ? { ...booking.ticket, marks } : BLANK;
  const canSplit = ticket.pieces > 1 && ticket.pieces <= MAX_PIECE_LABELS;
  const formId = React.useId();

  return (
    <div className="mx-auto max-w-7xl">
      <p className="mb-5 text-muted-foreground">
        Book the parcel and print its ticket at 4 × 6 inches, ready to stick on.
      </p>

      <div role="group" aria-label="How to make the ticket" className="mb-6 grid gap-2 sm:grid-cols-3">
        {SOURCES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)} className={TILE}>
            {label}
          </button>
        ))}
      </div>

      {justBooked && source === "booking" ? (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-navy-900 p-5 text-white sm:px-6"
        >
          <p className="flex items-center gap-3">
            <CircleCheck aria-hidden className="size-6 shrink-0 text-gold-400" />
            <span>
              <strong className="block font-display text-lg">
                Booked: <span className="font-mono">{justBooked.trackingId}</span>
              </strong>
              <span className="text-sm text-white/85">
                {formatMoney(justBooked.amountMinor, justBooked.currency)} paid{" "}
                {COUNTER_METHOD_META[justBooked.method].paidBy}. Print the ticket and stick it on the parcel.
              </span>
            </span>
          </p>
          <Button type="button" variant="gold" onClick={() => setSource("walk_in")}>
            Book another
          </Button>
        </div>
      ) : null}

      {/* Kept in the page while hidden, so looking something up does not lose a half-typed booking. */}
      <div hidden={source !== "walk_in"}>
        {walkIn.methods?.length ? null : (
          <p role="status" className="mb-6 rounded-2xl border border-warning/40 bg-gold-100 p-4 text-sm text-navy-950">
            {walkIn.methods
              ? "Walk-in booking is off. A super admin chooses how counters take payment under Settings, Compliance and fees."
              : "Walk-in booking is not switched on yet: it needs a staff login and the latest database update."}
          </p>
        )}
        <WalkInBooking {...walkIn} methods={walkIn.methods ?? [...COUNTER_METHODS]} onBooked={booked} />
      </div>

      <div
        hidden={source === "walk_in"}
        className={cn("items-start gap-6 lg:grid-cols-2", source !== "walk_in" && "grid")}
      >
        <section aria-label="Ticket details" className="rounded-3xl border bg-card p-5 sm:p-6">
          {byHand ? (
            <form
              id={formId}
              noValidate
              onSubmit={form.handleSubmit((ticket) =>
                print({ source: "hand", ticket, perPiece: perPiece && canSplit }),
              )}
              className="grid gap-7"
            >
              <PartyFields
                who="from"
                title="From"
                control={form.control}
                register={form.register}
                errors={form.formState.errors}
              />
              <PartyFields
                who="to"
                title="To"
                control={form.control}
                register={form.register}
                errors={form.formState.errors}
              />
              <datalist id="ticket-cities">
                {cities.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
              <ParcelFields control={form.control} register={form.register} errors={form.formState.errors} />
              <Controller
                control={form.control}
                name="marks"
                render={({ field }) => <Marks value={field.value} onChange={field.onChange} />}
              />
            </form>
          ) : (
            <div className="grid gap-7">
              <form onSubmit={search}>
                <Field
                  label="Tracking ID"
                  error={problem}
                  hint="Type it, or scan the barcode with a USB or Bluetooth scanner."
                >
                  {({ invalid: _invalid, ...p }) => (
                    <div className="flex gap-2">
                      <Input
                        {...p}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="JMS-NG-NG-000431"
                        autoCapitalize="characters"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={40}
                        className="font-mono uppercase placeholder:normal-case"
                      />
                      <Button type="submit" disabled={searching || !query.trim()} className="h-12">
                        <ScanLine aria-hidden className="size-4" /> {searching ? "Opening…" : "Open"}
                      </Button>
                    </div>
                  )}
                </Field>
              </form>
              {booking ? (
                <Marks value={marks} onChange={setMarks} />
              ) : (
                <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                  The names, addresses, weight and QR code are filled in from the booking.
                </p>
              )}
            </div>
          )}
        </section>

        <section aria-label="Your ticket" className="lg:sticky lg:top-24">
          <div className="mb-5 grid gap-3">
            {canSplit ? (
              <label className="flex items-center justify-between gap-4 rounded-2xl border bg-card px-4 py-3">
                <span className="text-sm">
                  <span className="block font-semibold">A ticket for each piece</span>
                  <span className="block text-muted-foreground">
                    Prints {ticket.pieces}, numbered 1 to {ticket.pieces}.
                  </span>
                </span>
                <Switch checked={perPiece} onCheckedChange={setPerPiece} />
              </label>
            ) : null}
            {byHand ? (
              <div className="flex gap-2">
                <Button type="submit" form={formId} size="lg" className="flex-1">
                  <Printer aria-hidden className="size-4" /> Print ticket
                </Button>
                <Button type="button" variant="outline" size="lg" onClick={() => form.reset(EMPTY)}>
                  Clear
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="lg"
                disabled={!booking}
                onClick={() =>
                  booking?.ticket.trackingId &&
                  print({
                    source: "booking",
                    trackingId: booking.ticket.trackingId,
                    marks,
                    perPiece: perPiece && canSplit,
                  })
                }
              >
                <Printer aria-hidden className="size-4" /> Print ticket
              </Button>
            )}
          </div>
          <ShippingTicket
            ticket={ticket}
            qr={byHand ? null : booking?.qr}
            className={cn(
              "transition-opacity [--ticket-behind:var(--background)]",
              !byHand && !booking && "opacity-50",
            )}
          />
          {byHand ? (
            <p className="mt-4 text-sm text-muted-foreground">
              A tracking ID is given when a shipment is booked. For a ticket with its ID, barcode and QR code, choose
              “Use a tracking ID”.
            </p>
          ) : null}
        </section>
      </div>

      <form ref={post} action="/api/admin/labels" method="post" target="_blank" hidden>
        <input type="hidden" name="request" />
      </form>
    </div>
  );
}

type Part = {
  control: Control<Values, unknown, HandTicket>;
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
};

function PartyFields({ who, title, register, errors }: Part & { who: "from" | "to"; title: string }) {
  const wrong = errors[who];
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-3 font-display text-lg font-bold">{title}</legend>
      <Field label="Name" required error={wrong?.name?.message}>
        {({ invalid: _invalid, ...p }) => (
          <Input {...p} {...register(`${who}.name`)} autoComplete="off" maxLength={80} />
        )}
      </Field>
      <Field label="Phone" required error={wrong?.phone?.message}>
        {({ invalid: _invalid, ...p }) => (
          <Input {...p} {...register(`${who}.phone`)} type="tel" autoComplete="off" maxLength={20} />
        )}
      </Field>
      <Field label="Address" required error={wrong?.address?.message}>
        {({ invalid: _invalid, ...p }) => (
          <Input {...p} {...register(`${who}.address`)} autoComplete="off" maxLength={160} />
        )}
      </Field>
      <Field label="City" required error={wrong?.city?.message}>
        {({ invalid: _invalid, ...p }) => (
          <Input {...p} {...register(`${who}.city`)} list="ticket-cities" autoComplete="off" maxLength={40} />
        )}
      </Field>
    </fieldset>
  );
}

function ParcelFields({ control, register, errors }: Part) {
  const number = (name: "pieces" | "weightKg" | "lengthCm" | "widthCm" | "heightCm", label: string, whole = false) => (
    <Field label={label} required error={errors[name]?.message}>
      {({ invalid: _invalid, ...p }) => (
        <Input {...p} {...register(name)} inputMode={whole ? "numeric" : "decimal"} autoComplete="off" maxLength={7} />
      )}
    </Field>
  );
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-3 font-display text-lg font-bold">Parcel</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service" required error={errors.tier?.message}>
          {({ invalid: _invalid, ...p }) => (
            <Controller
              control={control}
              name="tier"
              render={({ field }) => (
                <SelectBox
                  {...p}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  options={SERVICE_TIERS.map((tier) => ({ value: tier, label: TIER_META[tier].label }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Order number" hint="Optional" error={errors.reference?.message}>
          {({ invalid: _invalid, ...p }) => (
            <Input {...p} {...register("reference")} autoComplete="off" maxLength={40} />
          )}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {number("pieces", "Pieces", true)}
        {number("weightKg", "Total weight (kg)")}
      </div>
      <p className="-mb-2 text-sm text-muted-foreground">Size of one piece, in centimetres</p>
      <div className="grid grid-cols-3 gap-4">
        {number("lengthCm", "Length")}
        {number("widthCm", "Width")}
        {number("heightCm", "Height")}
      </div>
      <Controller
        control={control}
        name="handover"
        render={({ field }) => (
          <div role="group" aria-label="Collection" className="grid grid-cols-2 gap-2">
            {(["pickup", "drop_off"] as const).map((how) => (
              <button
                key={how}
                type="button"
                aria-pressed={field.value === how}
                onClick={() => field.onChange(how)}
                className={TILE}
              >
                {how === "pickup" ? "Pickup from door" : "Dropped off"}
              </button>
            ))}
          </div>
        )}
      />
    </fieldset>
  );
}
