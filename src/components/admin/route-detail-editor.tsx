"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";

import { confirmDialog } from "@/components/ui/confirm-dialog";
import { DateTimeField, SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";
import { fromLagosInput } from "@/lib/dates/calendar";
import { calculatePrice, formatMoney, type RateCard } from "@/lib/pricing/engine";
import { fromRateForm, toRateForm, type RateForm } from "@/lib/pricing/rate-form";
import { cn } from "@/lib/utils";
import { createRateDraft, publishRateDraft, updateAdminRoute } from "@/server/actions/admin-routes";

export type RateRow = {
  id: string;
  version: number;
  currency: "NGN" | "GHS";
  basis: "weight" | "cbm";
  base_rate: number;
  per_unit_rate: number;
  route_rate_multiplier_bps: number;
  volumetric_divisor: number;
  fuel_surcharge_bps: number;
  customs_handling_fee: number;
  margin_bps: number;
  min_charge: number;
  effective_from: string;
  effective_to: string | null;
  is_published: boolean;
  placeholder: boolean;
};
export type RouteDetail = {
  id: string;
  origin_city_id: string;
  destination_city_id: string;
  service_tier: string;
  is_active: boolean;
  transit_days_min: number;
  transit_days_max: number;
  requires_customs: boolean;
  notes: string | null;
};

const input = "mt-1 h-12 w-full rounded-xl border bg-background px-3.5 text-base";
const card = "rounded-[24px] border bg-card p-5 sm:p-6";
const primary = "h-12 rounded-full bg-blue-700 px-6 text-sm font-bold text-white disabled:opacity-50";

const toCard = (r: RateRow): RateCard => ({
  currency: r.currency,
  basis: r.basis,
  baseRate: Number(r.base_rate),
  perUnitRate: Number(r.per_unit_rate),
  minCharge: Number(r.min_charge),
  customsHandlingFee: Number(r.customs_handling_fee),
  routeRateMultiplierBps: r.route_rate_multiplier_bps,
  volumetricDivisor: r.volumetric_divisor,
  fuelSurchargeBps: r.fuel_surcharge_bps,
  marginBps: r.margin_bps,
});

type FieldInfo = { key: keyof RateForm; label: string; help: string; unit: "money" | "percent" | "number" };

const FIELDS = (basis: RateForm["basis"], customs: boolean): FieldInfo[] => [
  { key: "baseRate", label: "Starting price", help: "Charged once on every shipment.", unit: "money" },
  {
    key: "perUnitRate",
    label: basis === "weight" ? "Price per kilo" : "Price per cubic metre",
    help: basis === "weight" ? "Times the weight, or the box's size weight." : "Times the space the goods take.",
    unit: "money",
  },
  { key: "minCharge", label: "Lowest price", help: "No shipment costs less than this.", unit: "money" },
  ...(customs
    ? [{ key: "customsHandlingFee", label: "Customs handling", help: "Added once.", unit: "money" } as const]
    : []),
  { key: "fuelPercent", label: "Fuel", help: "Added to the lines above.", unit: "percent" },
  { key: "servicePercent", label: "Service fee", help: "The JMS margin, added to everything.", unit: "percent" },
  { key: "routePercent", label: "Route rate", help: "100% is the plain price per kilo.", unit: "percent" },
  ...(basis === "weight"
    ? [
        {
          key: "volumetricDivisor",
          label: "Size divisor",
          help: "5000 for air, 4000 for road is usual.",
          unit: "number",
        } as const,
      ]
    : []),
];

export function RouteDetailEditor({
  route,
  originName,
  destinationName,
  currency,
  cards,
}: {
  route: RouteDetail;
  originName: string;
  destinationName: string;
  currency: "NGN" | "GHS";
  cards: RateRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  // Prices in force, or the newest version there is: staff change numbers, they do not start from zero.
  const [openedAt] = React.useState(() => Date.now());
  const current = cards.find(
    (c) =>
      c.is_published &&
      Date.parse(c.effective_from) <= openedAt &&
      (!c.effective_to || Date.parse(c.effective_to) > openedAt),
  );
  const [form, setForm] = React.useState<RateForm>(() =>
    toRateForm(
      cards[0]
        ? toCard(current ?? cards[0])
        : {
            basis: route.service_tier === "sea" ? "cbm" : "weight",
            baseRate: 0,
            perUnitRate: 0,
            minCharge: 0,
            customsHandlingFee: 0,
            routeRateMultiplierBps: 10_000,
            volumetricDivisor: ["road", "standard"].includes(route.service_tier) ? 4000 : 5000,
            fuelSurchargeBps: 0,
            marginBps: 0,
          },
    ),
  );
  const [startsAt, setStartsAt] = React.useState("");
  const [sample, setSample] = React.useState({ actualKg: "2", lengthCm: "30", widthCm: "20", heightCm: "15" });
  const set = (name: keyof RateForm, value: string) => {
    setMessage(null);
    setForm((v) => ({ ...v, [name]: value }));
  };

  const next = fromRateForm(form, currency);
  const priceWith = (rate: RateCard | null) => {
    const parcel = {
      actualKg: Number(sample.actualKg),
      lengthCm: Number(sample.lengthCm),
      widthCm: Number(sample.widthCm),
      heightCm: Number(sample.heightCm),
    };
    if (!rate || Object.values(parcel).some((v) => !(v > 0))) return null;
    try {
      return calculatePrice({ card: rate, international: route.requires_customs, parcels: [parcel] });
    } catch {
      return null;
    }
  };
  const preview = priceWith(next);
  const before = current ? priceWith(toCard(current)) : null;

  async function run(work: () => Promise<{ ok: boolean; text: string }>) {
    setBusy(true);
    setMessage(null);
    const result = await work();
    setBusy(false);
    setMessage(result);
    if (result.ok) router.refresh();
  }

  const updateRoute = (data: FormData) =>
    run(async () => {
      const r = await updateAdminRoute({
        id: route.id,
        isActive: data.get("isActive") === "on",
        transitDaysMin: Number(data.get("min")),
        transitDaysMax: Number(data.get("max")),
        notes: String(data.get("notes") ?? ""),
      });
      return { ok: r.ok, text: r.ok ? "Route saved." : r.message };
    });

  const saveRate = (publishNow: boolean) =>
    run(async () => {
      const from = startsAt ? fromLagosInput(startsAt) : new Date().toISOString();
      if (!from) return { ok: false, text: "Choose a valid start date." };
      const { routePercent, fuelPercent, servicePercent, volumetricDivisor, ...money } = form;
      void [routePercent, fuelPercent, servicePercent, volumetricDivisor];
      const draft = await createRateDraft({
        ...money,
        routeId: route.id,
        currency,
        routeRateMultiplierBps: next!.routeRateMultiplierBps,
        volumetricDivisor: next!.volumetricDivisor,
        fuelSurchargeBps: next!.fuelSurchargeBps,
        marginBps: next!.marginBps,
        effectiveFrom: from,
      });
      if (!draft.ok) return { ok: false, text: draft.message };
      if (!publishNow) return { ok: true, text: "Draft saved. Publish it from the list below when you are ready." };
      const live = await publishRateDraft(draft.id);
      if (!live.ok) return { ok: false, text: `${live.message} It is saved as a draft below.` };
      return {
        ok: true,
        text: startsAt ? "Published. It takes over on the start date." : "Published. The site and checkout use it now.",
      };
    });

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-blue-700 dark:text-highlight">
        <Link href="/admin/routes" className="inline-flex items-center gap-1.5">
          <ArrowLeft className="size-4" />
          All routes
        </Link>
        <Link href="/admin/pricing">Prices on the site</Link>
      </div>
      <header className="rounded-[28px] bg-navy-900 p-6 text-white sm:p-7">
        <h2 className="font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
          {originName === destinationName ? `Within ${originName}` : `${originName} to ${destinationName}`}
        </h2>
        <p className="mt-2 text-sm text-slate-100/80 first-letter:uppercase">
          {route.service_tier.replaceAll("_", " ")}, {route.requires_customs ? "international" : "domestic"}
        </p>
      </header>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn(
            "rounded-2xl px-5 py-4 text-sm",
            message.ok
              ? "bg-green-50 text-green-900 dark:bg-green-900/30 dark:text-green-200"
              : "bg-red-50 text-red-900 dark:bg-red-900/30 dark:text-red-200",
          )}
        >
          {message.text}
        </p>
      )}

      <div id="price" className="grid scroll-mt-24 items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(290px,1fr)]">
        <section className={card}>
          <h3 className="font-display text-xl font-bold">{current ? "Change the price" : "Set the price"}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {current
              ? "These are today's rates. Change what you need; the old version stays in the history."
              : "This route has no published price yet, so customers cannot book it."}{" "}
            Amounts are in {currency === "NGN" ? "naira" : "cedis"}.
          </p>
          <div className="mt-5 grid gap-x-4 gap-y-4 sm:grid-cols-2">
            <label className="text-sm font-medium sm:col-span-2">
              Priced by
              <SelectField value={form.basis} onChange={(e) => set("basis", e.target.value)} className={input}>
                <option value="weight">Weight</option>
                <option value="cbm">Space (cubic metres)</option>
              </SelectField>
            </label>
            {FIELDS(form.basis, route.requires_customs).map((f) => (
              <label key={f.key} className="text-sm font-medium">
                {f.label}
                {f.unit === "percent" && " (%)"}
                <NumberInput
                  min="0"
                  step={f.unit === "number" ? "1" : "0.01"}
                  by={f.unit === "money" ? 50 : f.unit === "percent" ? 1 : 500}
                  value={form[f.key]}
                  onChange={(e) => set(f.key, e.target.value)}
                  className={input}
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">{f.help}</span>
              </label>
            ))}
            <label className="text-sm font-medium sm:col-span-2">
              Starts on
              <DateTimeField value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="mt-1" />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                Leave empty to start straight away. Lagos time.
              </span>
            </label>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || !preview}
              onClick={async () => {
                const yes = await confirmDialog({
                  title: "Publish this price?",
                  description: `${before ? `The sample box goes from ${formatMoney(before.total, currency)} to` : "The sample box costs"} ${formatMoney(preview!.total, currency)}. ${startsAt ? `It starts on ${toReadable(startsAt)}.` : "Customers pay it from now on."}`,
                  confirmLabel: "Publish",
                });
                if (yes) void saveRate(true);
              }}
              className={primary}
            >
              Publish price
            </button>
            <button
              type="button"
              disabled={busy || !preview}
              onClick={() => void saveRate(false)}
              className="h-12 rounded-full border px-6 text-sm font-semibold disabled:opacity-50"
            >
              Save as draft
            </button>
          </div>
        </section>

        <aside className={cn(card, "lg:sticky lg:top-24")}>
          <h3 className="font-display text-xl font-bold">What a customer pays</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(
              [
                ["actualKg", "Weight (kg)"],
                ["lengthCm", "Length (cm)"],
                ["widthCm", "Width (cm)"],
                ["heightCm", "Height (cm)"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="text-xs font-medium">
                {label}
                <NumberInput
                  min="0.01"
                  step="0.01"
                  by={1}
                  value={sample[key]}
                  onChange={(e) => setSample((v) => ({ ...v, [key]: e.target.value }))}
                  className={input}
                />
              </label>
            ))}
          </div>
          {preview ? (
            <>
              <dl className="mt-5 space-y-2 border-t pt-4 text-sm">
                {preview.lines.map((line) => (
                  <div key={line.code} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{line.label}</dt>
                    <dd className="tabular-nums">{formatMoney(line.amount, currency)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 flex items-baseline justify-between border-t pt-4 font-display text-2xl font-bold tabular-nums">
                <span className="text-base">New price</span>
                {formatMoney(preview.total, currency)}
              </p>
              {before && (
                <p className="mt-1 flex justify-between text-sm text-muted-foreground tabular-nums">
                  <span>Today</span>
                  {formatMoney(before.total, currency)}
                </p>
              )}
            </>
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">Fill in every rate and the size of the box.</p>
          )}
        </aside>
      </div>

      <form action={updateRoute} className={cn(card, "grid gap-4 sm:grid-cols-3")}>
        <h3 className="font-display text-xl font-bold sm:col-span-3">Delivery time and availability</h3>
        <label className="text-sm font-medium">
          Fastest (days)
          <NumberInput name="min" min="0" defaultValue={route.transit_days_min} className={input} />
        </label>
        <label className="text-sm font-medium">
          Slowest (days)
          <NumberInput name="max" min="0" defaultValue={route.transit_days_max} className={input} />
        </label>
        <label className="flex h-12 items-center gap-3 self-end rounded-xl border px-4 text-sm font-medium">
          <input name="isActive" type="checkbox" defaultChecked={route.is_active} className="size-4" />
          Customers can book it
        </label>
        <label className="text-sm font-medium sm:col-span-3">
          Internal notes
          <textarea
            name="notes"
            defaultValue={route.notes ?? ""}
            maxLength={1000}
            className="mt-1 min-h-20 w-full rounded-xl border bg-background p-3"
          />
        </label>
        <div className="sm:col-span-3">
          <button disabled={busy} className={primary}>
            Save route
          </button>
        </div>
      </form>

      <section className={card}>
        <h3 className="font-display text-xl font-bold">Price history</h3>
        <ul className="mt-3 divide-y">
          {cards.map((c) => {
            const total = priceWith(toCard(c));
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold">
                    Version {c.version}
                    {total && `, ${formatMoney(total.total, c.currency)} for the box above`}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    From {when(c.effective_from)}
                    {c.effective_to ? ` to ${when(c.effective_to)}` : ""}
                  </p>
                </div>
                {c.placeholder ? (
                  <Tag className="bg-amber-100 text-amber-900">Sample, never charged</Tag>
                ) : c.id === current?.id ? (
                  <Tag className="bg-green-100 text-green-800">
                    <CheckCircle2 className="size-3" />
                    In use
                  </Tag>
                ) : c.is_published ? (
                  <Tag className="bg-muted text-muted-foreground">
                    {Date.parse(c.effective_from) > openedAt ? "Starts later" : "Replaced"}
                  </Tag>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const r = await publishRateDraft(c.id);
                        return {
                          ok: r.ok,
                          text: r.ok ? "Published. Checkout uses it from its start date." : r.message,
                        };
                      })
                    }
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold text-blue-700 disabled:opacity-50 dark:text-highlight"
                  >
                    <ShieldCheck className="size-4" />
                    Publish draft
                  </button>
                )}
              </li>
            );
          })}
          {cards.length === 0 && <li className="py-6 text-sm text-muted-foreground">No prices yet.</li>}
        </ul>
      </section>
    </div>
  );
}

const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
const when = (iso: string) => format.format(new Date(iso));
const toReadable = (lagos: string) => {
  const iso = fromLagosInput(lagos);
  return iso ? when(iso) : "the date you chose";
};

function Tag({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", className)}>
      {children}
    </span>
  );
}
