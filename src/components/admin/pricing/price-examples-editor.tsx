"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpRight, Plus, X } from "lucide-react";

import { PriceBoard } from "@/components/marketing/pricing/price-board";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";
import type { NetworkSnapshot } from "@/lib/network/serviceability";
import { priceExamplesSchema, type PriceExamples } from "@/lib/pricing/examples";
import { samplePrices } from "@/lib/services/sample-prices";
import { cn } from "@/lib/utils";
import { saveSiteSetting } from "@/server/actions/admin-page-text";

const SIZE = [
  { key: "actualKg", label: "Weight (kg)", step: 0.1 },
  { key: "lengthCm", label: "Length (cm)", step: 1 },
  { key: "widthCm", label: "Width (cm)", step: 1 },
  { key: "heightCm", label: "Height (cm)", step: 1 },
] as const;

type Draft = { parcel: Record<(typeof SIZE)[number]["key"], string>; routes: PriceExamples["routes"] };
const toDraft = (v: PriceExamples): Draft => ({
  parcel: {
    actualKg: String(v.parcel.actualKg),
    lengthCm: String(v.parcel.lengthCm),
    widthCm: String(v.parcel.widthCm),
    heightCm: String(v.parcel.heightCm),
  },
  routes: v.routes,
});

const pairKey = (r: { originCityId: string; destinationCityId: string }) => `${r.originCityId}>${r.destinationCityId}`;

/** Chooses what the price list on /pricing shows. The table below it is the one visitors see. */
export function PriceExamplesEditor({
  net,
  value,
  canSave,
}: {
  net: NetworkSnapshot;
  value: PriceExamples;
  canSave: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = React.useState(() => toDraft(value));
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = React.useTransition();
  const [adding, setAdding] = React.useState("");

  const city = React.useMemo(() => new Map(net.cities.map((c) => [c.id, c.name])), [net]);
  const name = (r: { originCityId: string; destinationCityId: string }) => {
    const [from, to] = [
      city.get(r.originCityId) ?? r.originCityId,
      city.get(r.destinationCityId) ?? r.destinationCityId,
    ];
    return from === to ? `Within ${from}` : `${from} to ${to}`;
  };
  const pairs = React.useMemo(() => {
    const seen = new Map<string, { originCityId: string; destinationCityId: string }>();
    for (const r of net.routes)
      seen.set(`${r.originCityId}>${r.destinationCityId}`, {
        originCityId: r.originCityId,
        destinationCityId: r.destinationCityId,
      });
    return [...seen.values()].sort((a, b) =>
      `${city.get(a.originCityId)} ${city.get(a.destinationCityId)}`.localeCompare(
        `${city.get(b.originCityId)} ${city.get(b.destinationCityId)}`,
      ),
    );
  }, [net, city]);

  const parsed = priceExamplesSchema.safeParse({
    parcel: Object.fromEntries(
      SIZE.map((s) => [s.key, draft.parcel[s.key] === "" ? undefined : Number(draft.parcel[s.key])]),
    ),
    routes: draft.routes,
  });
  const prices = parsed.success ? samplePrices(net, parsed.data.routes, parsed.data.parcel) : [];
  const served = new Set(pairs.map(pairKey));
  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(value));
  const free = pairs.filter((p) => !draft.routes.some((r) => pairKey(r) === pairKey(p)));

  const setRoutes = (routes: PriceExamples["routes"]) => {
    setMessage(null);
    setDraft((d) => ({ ...d, routes }));
  };
  const move = (i: number, by: number) => {
    const next = [...draft.routes];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    setRoutes(next);
  };

  return (
    <section aria-labelledby="shown" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="shown" className="font-display text-xl font-bold tracking-[-0.02em]">
            The price list on the site
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Choose the sample box and the routes. The prices come from each route&apos;s own rates, so they always match
            what customers pay.
          </p>
        </div>
        <a
          href="/pricing#sample-prices"
          target="_blank"
          className="inline-flex h-11 items-center gap-1.5 rounded-full border bg-card px-5 text-sm font-semibold text-blue-700 dark:text-highlight"
        >
          View on site <ArrowUpRight className="size-4" />
        </a>
      </div>

      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <fieldset className="h-fit rounded-[24px] border bg-card p-5">
          <legend className="sr-only">Sample box</legend>
          <p aria-hidden className="font-semibold">
            Sample box
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {SIZE.map((s) => (
              <label key={s.key} className="text-xs font-medium">
                {s.label}
                <NumberInput
                  value={draft.parcel[s.key]}
                  min={s.key === "actualKg" ? 0.1 : 1}
                  step="any"
                  by={s.step === 1 ? 1 : 0.5}
                  onChange={(e) => {
                    setMessage(null);
                    setDraft((d) => ({ ...d, parcel: { ...d.parcel, [s.key]: e.target.value } }));
                  }}
                  className="mt-1 h-12 w-full rounded-xl border bg-background px-3.5 text-base"
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="rounded-[24px] border bg-card p-5">
          <p className="font-semibold">Routes, in the order they show</p>
          <ol className="mt-3 grid gap-2">
            {draft.routes.map((r, i) => (
              <li key={pairKey(r)} className="flex items-center gap-2 rounded-xl bg-muted py-1.5 pr-1.5 pl-4 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">
                  {name(r)}
                  {!served.has(pairKey(r)) && (
                    <span className="ml-2 font-normal text-amber-800 dark:text-gold-400">
                      has no live price, so it is not shown
                    </span>
                  )}
                </span>
                <IconButton label={`Move ${name(r)} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="size-4" />
                </IconButton>
                <IconButton
                  label={`Move ${name(r)} down`}
                  disabled={i === draft.routes.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown className="size-4" />
                </IconButton>
                <IconButton label={`Remove ${name(r)}`} onClick={() => setRoutes(draft.routes.filter((x) => x !== r))}>
                  <X className="size-4" />
                </IconButton>
              </li>
            ))}
          </ol>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <SelectField
              aria-label="Route to add"
              value={adding}
              onChange={(e) => setAdding(e.target.value)}
              className="h-12 w-full rounded-xl border bg-background px-3.5 text-base"
            >
              <option value="">Choose a route to add</option>
              {free.map((p) => (
                <option key={pairKey(p)} value={pairKey(p)}>
                  {name(p)}
                </option>
              ))}
            </SelectField>
            <button
              type="button"
              disabled={!adding || draft.routes.length >= 12}
              onClick={() => {
                const pick = free.find((p) => pairKey(p) === adding);
                if (pick) setRoutes([...draft.routes, pick]);
                setAdding("");
              }}
              className="inline-flex h-12 items-center gap-1.5 rounded-full border px-5 text-sm font-semibold disabled:opacity-40"
            >
              <Plus className="size-4" />
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-[32px] bg-slate-100 p-3 text-slate-900 sm:p-5">
        {parsed.success ? (
          <PriceBoard prices={prices} caption="Prices as visitors see them" />
        ) : (
          <p role="alert" className="p-4 text-sm text-red-700">
            {parsed.error.issues[0]?.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={!changed || !parsed.success || pending || !canSave}
          onClick={() =>
            start(async () => {
              if (!parsed.success) return;
              const r = await saveSiteSetting("price_examples", parsed.data);
              setMessage({ ok: r.ok, text: r.message });
              if (r.ok) router.refresh();
            })
          }
          className="h-12 rounded-full bg-blue-700 px-7 text-sm font-bold text-white disabled:opacity-50"
        >
          {pending ? "Publishing…" : "Publish price list"}
        </button>
        {message ? (
          <p
            role={message.ok ? "status" : "alert"}
            className={cn(
              "text-sm",
              message.ok ? "text-green-800 dark:text-green-400" : "text-red-700 dark:text-red-400",
            )}
          >
            {message.text}
          </p>
        ) : (
          changed && <p className="text-sm text-muted-foreground">Not on the site yet.</p>
        )}
      </div>
    </section>
  );
}

function IconButton({ label, ...props }: { label: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30"
      {...props}
    />
  );
}
