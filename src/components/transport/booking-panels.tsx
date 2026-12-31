"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, Siren } from "lucide-react";

import { MapView } from "@/components/ui/map-view";
import { distanceKm, etaMinutes, formatDuration } from "@/lib/transport/geo";
import { RATING_DIMENSIONS } from "@/lib/transport/ratings";
import { CASE_CATEGORY_LABEL, COMPLAINT_CATEGORIES, INCIDENT_CATEGORIES } from "@/lib/transport/schemas";
import { TRIP_STATUS_META, displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import {
  cancelTicket,
  customerCaseMessage,
  openTransportCase,
  requestLuggageCollection,
  submitRating,
  tripLive,
} from "@/server/actions/transport-customer";
import { DateTimeField, SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

const input = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";

function Msg({ m }: { m: { ok: boolean; text: string } | null }) {
  if (!m) return null;
  return (
    <p role={m.ok ? "status" : "alert"} className={`text-sm ${m.ok ? "text-green-700" : "text-red-700"}`}>
      {m.text}
    </p>
  );
}

/** Live status and vehicle position, refreshed every 20 seconds while the page is open. */
export function TripLive({
  bookingId,
  destination,
  origin,
  initial,
}: {
  bookingId: string;
  destination: { lat: number | null; lng: number | null; name: string };
  origin: { lat: number | null; lng: number | null; name: string };
  initial: Awaited<ReturnType<typeof tripLive>>;
}) {
  const [live, setLive] = React.useState(initial);
  React.useEffect(() => {
    if (!live || ["completed", "cancelled"].includes(live.status)) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void tripLive(bookingId).then((r) => r && setLive(r));
    }, 20_000);
    return () => clearInterval(t);
  }, [bookingId, live]);
  if (!live) return null;
  const phase = isTripPhase(live.status) ? live.status : "scheduled";
  const shown = displayStatus(phase, live.isDelayed);
  const loc = live.location;
  const remaining =
    loc && destination.lat !== null && destination.lng !== null
      ? distanceKm(loc, { lat: destination.lat, lng: destination.lng })
      : null;
  const markers = [
    ...(origin.lat !== null && origin.lng !== null
      ? [{ id: "o", position: { lat: origin.lat, lng: origin.lng }, label: origin.name, kind: "pickup" as const }]
      : []),
    ...(destination.lat !== null && destination.lng !== null
      ? [
          {
            id: "d",
            position: { lat: destination.lat, lng: destination.lng },
            label: destination.name,
            kind: "dropoff" as const,
          },
        ]
      : []),
    ...(loc ? [{ id: "v", position: { lat: loc.lat, lng: loc.lng }, label: "Vehicle", kind: "rider" as const }] : []),
  ];
  return (
    <div className="space-y-3">
      <p className="text-sm" aria-live="polite">
        <span className="font-semibold">{TRIP_STATUS_META[shown].label}</span>
        {live.isDelayed ? ` · about ${live.delayMinutes} minutes late` : ""}
        {remaining !== null && ["departed", "in_transit"].includes(phase)
          ? ` · ${Math.round(remaining)} km to go, about ${formatDuration(etaMinutes(remaining, loc?.speedKmh))}`
          : ""}
      </p>
      {markers.length ? <MapView ariaLabel="Trip map" markers={markers} fit className="h-64 rounded-2xl" /> : null}
      {loc ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="size-3.5" aria-hidden /> Last position{" "}
          {new Date(loc.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. Positions update while
          the driver&apos;s app is open.
        </p>
      ) : null}
    </div>
  );
}

export function CancelTicketButton({ ticketId, refundText }: { ticketId: string; refundText: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [pending, start] = React.useTransition();
  const [m, setM] = React.useState<{ ok: boolean; text: string } | null>(null);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-red-700 underline">
        Cancel this ticket
      </button>
    );
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await cancelTicket({ ticketId, reason });
          setM({ ok: r.ok, text: r.message ?? "" });
          if (r.ok) router.refresh();
        });
      }}
    >
      <p className="text-sm text-muted-foreground">{refundText}</p>
      <label className="block text-sm font-medium">
        Reason
        <input required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
      </label>
      <div className="flex gap-2">
        <button
          disabled={pending}
          className="h-10 rounded-xl bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          Cancel ticket
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-10 rounded-xl border px-4 text-sm font-semibold"
        >
          Keep it
        </button>
      </div>
      <Msg m={m} />
    </form>
  );
}

export function RatingForm({
  bookingId,
  initial,
}: {
  bookingId: string;
  initial?: Record<string, number | string | null> | null;
}) {
  const router = useRouter();
  const [scores, setScores] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(RATING_DIMENSIONS.map((d) => [d.key, Number(initial?.[d.key] ?? 0)])),
  );
  const [review, setReview] = React.useState(String(initial?.review ?? ""));
  const [pending, start] = React.useTransition();
  const [m, setM] = React.useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      id="rate"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await submitRating({ bookingId, ...scores, review });
          setM({ ok: r.ok, text: r.message ?? "" });
          if (r.ok) router.refresh();
        });
      }}
    >
      {RATING_DIMENSIONS.map((d) => (
        <fieldset key={d.key} className="flex flex-wrap items-center justify-between gap-2">
          <legend className="sr-only">{d.label}</legend>
          <span className="text-sm font-medium" aria-hidden>
            {d.label}
          </span>
          <div className="flex gap-1" role="radiogroup" aria-label={d.label}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={scores[d.key] === n}
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                onClick={() => setScores((s) => ({ ...s, [d.key]: n }))}
                className={`grid size-9 place-items-center rounded-lg border text-lg ${n <= (scores[d.key] ?? 0) ? "border-gold-500 bg-gold-100 text-gold-500" : "text-slate-300"}`}
              >
                ★
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <label className="block text-sm font-medium">
        Your review (optional)
        <textarea
          value={review}
          onChange={(e) => setReview(e.target.value)}
          maxLength={2000}
          rows={3}
          className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
        />
      </label>
      <button
        disabled={pending || Object.values(scores).some((v) => !v)}
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {initial ? "Update rating" : "Submit rating"}
      </button>
      <Msg m={m} />
    </form>
  );
}

export function CaseForm({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [kind, setKind] = React.useState<"complaint" | "safety_incident">("complaint");
  const [pending, start] = React.useTransition();
  const [m, setM] = React.useState<{ ok: boolean; text: string } | null>(null);
  const cats = kind === "complaint" ? COMPLAINT_CATEGORIES : INCIDENT_CATEGORIES;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        data.set("bookingId", bookingId);
        data.set("kind", kind);
        start(async () => {
          const r = await openTransportCase(data);
          setM({ ok: r.ok, text: r.message ?? "" });
          if (r.ok) {
            form.reset();
            router.refresh();
          }
        });
      }}
    >
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type of report">
        {(["complaint", "safety_incident"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${kind === k ? (k === "complaint" ? "border-blue-700 bg-blue-50" : "border-red-700 bg-red-50 text-red-800") : ""}`}
          >
            {k === "safety_incident" ? <Siren className="size-4" aria-hidden /> : null}
            {k === "complaint" ? "Complaint" : "Safety incident"}
          </button>
        ))}
      </div>
      {kind === "safety_incident" ? (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          If anyone is hurt or in danger, call emergency services (112) first. This report alerts the JMS safety team
          straight away.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          What happened?
          <SelectField name="category" required className={input}>
            {cats.map((c) => (
              <option key={c} value={c}>
                {CASE_CATEGORY_LABEL[c]}
              </option>
            ))}
          </SelectField>
        </label>
        <label className="block text-sm font-medium">
          When (optional)
          <DateTimeField name="occurredAt" className="mt-1" />
        </label>
      </div>
      <label className="block text-sm font-medium">
        Details
        <textarea
          name="description"
          required
          minLength={10}
          maxLength={4000}
          rows={4}
          className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
        />
      </label>
      <label className="block text-sm font-medium">
        Photo or document (optional)
        <input
          name="evidence"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="mt-1 block w-full text-sm"
        />
      </label>
      <button
        disabled={pending}
        className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-60 ${kind === "complaint" ? "bg-blue-700" : "bg-red-700"}`}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Send report
      </button>
      <Msg m={m} />
    </form>
  );
}

export function CaseMessage({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [body, setBody] = React.useState("");
  const [pending, start] = React.useTransition();
  const [m, setM] = React.useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await customerCaseMessage({ caseId, body });
          setM({ ok: r.ok, text: r.message ?? "" });
          if (r.ok) {
            setBody("");
            router.refresh();
          }
        });
      }}
    >
      <label className="block text-sm font-medium">
        Add information
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          minLength={2}
          rows={3}
          className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
        />
      </label>
      <button
        disabled={pending}
        className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60"
      >
        Send
      </button>
      <Msg m={m} />
    </form>
  );
}

type Piece = { description: string; weightKg: string; lengthCm: string; widthCm: string; heightCm: string };
const blankPiece: Piece = { description: "", weightKg: "", lengthCm: "", widthCm: "", heightCm: "" };

export function LuggageForm({
  bookingId,
  defaults,
}: {
  bookingId: string;
  defaults: { name: string; phone: string; originCity: string; destinationCity: string; countryCode: string };
}) {
  const router = useRouter();
  const [pieces, setPieces] = React.useState<Piece[]>([{ ...blankPiece }]);
  const [pending, start] = React.useTransition();
  const [m, setM] = React.useState<{ ok: boolean; text: string } | null>(null);
  const setPiece = (i: number, patch: Partial<Piece>) =>
    setPieces((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const addr = (prefix: string, city: string) => ({
          name: String(d.get(`${prefix}Name`) ?? ""),
          phone: String(d.get(`${prefix}Phone`) ?? ""),
          line1: String(d.get(`${prefix}Line1`) ?? ""),
          city,
          countryCode: defaults.countryCode,
        });
        start(async () => {
          const r = await requestLuggageCollection({
            bookingId,
            pieces,
            collection: addr("c", defaults.originCity),
            destination: addr("d", defaults.destinationCity),
            preferredTime: String(d.get("preferredTime") ?? ""),
          });
          setM({ ok: r.ok, text: r.message ?? "" });
          if (r.ok) router.push(r.next);
        });
      }}
    >
      {pieces.map((p, i) => (
        <fieldset key={i} className="grid gap-2 rounded-2xl border p-3 sm:grid-cols-5">
          <legend className="px-1 text-sm font-bold">Item {i + 1}</legend>
          <label className="block text-xs font-medium sm:col-span-5">
            What is it?
            <input
              required
              value={p.description}
              placeholder="e.g. Large suitcase of clothes"
              onChange={(e) => setPiece(i, { description: e.target.value })}
              className={input}
            />
          </label>
          {(["weightKg", "lengthCm", "widthCm", "heightCm"] as const).map((k) => (
            <label key={k} className="block text-xs font-medium">
              {{ weightKg: "Weight (kg)", lengthCm: "Length (cm)", widthCm: "Width (cm)", heightCm: "Height (cm)" }[k]}
              <NumberInput
                required
                min={0.1}
                step="0.1"
                value={p[k]}
                onChange={(e) => setPiece(i, { [k]: e.target.value })}
                className={input}
              />
            </label>
          ))}
          {pieces.length > 1 ? (
            <button
              type="button"
              onClick={() => setPieces((ps) => ps.filter((_, j) => j !== i))}
              className="self-end text-xs font-semibold text-red-700 underline"
            >
              Remove
            </button>
          ) : null}
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => setPieces((ps) => (ps.length < 20 ? [...ps, { ...blankPiece }] : ps))}
        className="text-sm font-semibold text-blue-700 dark:text-highlight underline"
      >
        Add another item
      </button>
      <div className="grid gap-3 sm:grid-cols-2">
        <fieldset className="space-y-2 rounded-2xl border p-3">
          <legend className="px-1 text-sm font-bold">Collect from ({defaults.originCity})</legend>
          <input
            name="cName"
            required
            defaultValue={defaults.name}
            placeholder="Contact name"
            aria-label="Collection contact name"
            className={input}
          />
          <input
            name="cPhone"
            required
            defaultValue={defaults.phone}
            placeholder="+234…"
            aria-label="Collection phone"
            className={input}
          />
          <input
            name="cLine1"
            required
            placeholder="Street address"
            aria-label="Collection address"
            className={input}
          />
        </fieldset>
        <fieldset className="space-y-2 rounded-2xl border p-3">
          <legend className="px-1 text-sm font-bold">Deliver to ({defaults.destinationCity})</legend>
          <input
            name="dName"
            required
            defaultValue={defaults.name}
            placeholder="Contact name"
            aria-label="Delivery contact name"
            className={input}
          />
          <input
            name="dPhone"
            required
            defaultValue={defaults.phone}
            placeholder="+234…"
            aria-label="Delivery phone"
            className={input}
          />
          <input name="dLine1" required placeholder="Street address" aria-label="Delivery address" className={input} />
        </fieldset>
      </div>
      <label className="block max-w-sm text-sm font-medium">
        Preferred collection time (optional)
        <input name="preferredTime" maxLength={60} placeholder="e.g. Friday morning" className={input} />
      </label>
      <button
        disabled={pending}
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Continue to price and pay
      </button>
      <Msg m={m} />
    </form>
  );
}
