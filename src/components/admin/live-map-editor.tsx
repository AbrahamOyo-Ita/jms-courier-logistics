"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Globe, MapPin, Plane, Plus, Search, Ship, Trash2, Truck } from "lucide-react";

import { LiveMap } from "@/components/marketing/network/live-map";
import { MapBase } from "@/components/marketing/network/map-base";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  buildLiveMap,
  countryName,
  MAP_MODES,
  pairKey,
  type LiveMapConfig,
  type MapMode,
  type MapNetwork,
  type MapPlaceInput,
  type MapSpeed,
} from "@/lib/network/live-map";
import type { MapRegion } from "@/lib/network/map-regions";
import { capitalId, STATE_CAPITALS } from "@/lib/network/nigeria";
import { cn } from "@/lib/utils";
import { resetLiveMap, saveLiveMap } from "@/server/actions/admin-live-map";

const MODE_ICON = { road: Truck, air: Plane, sea: Ship } as const;
const MODE_NAME: Record<MapMode, string> = { road: "Road", air: "Air", sea: "Sea" };
const SPEEDS: { id: MapSpeed; name: string }[] = [
  { id: "calm", name: "Calm" },
  { id: "normal", name: "Normal" },
  { id: "lively", name: "Lively" },
];
const TABS = ["Places", "Connections", "Movement"] as const;

const slug = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50) || "place";

const without = <T,>(list: T[], item: T) => list.filter((x) => x !== item);

/**
 * Arranges the public site's live map. The preview is the same component visitors see, fed
 * with the unsaved version. Bookable cities and connections come from Routes and can only be
 * renamed, moved or hidden here. A place added here is either served (priced on request) or
 * coming soon; only an active route makes it bookable.
 */
export function LiveMapEditor({
  network,
  initial,
  countries,
  states,
  preview,
}: {
  network: MapNetwork;
  initial: LiveMapConfig;
  countries: MapRegion[];
  states: MapRegion[];
  /** No staff account or database: everything works except publishing. */
  preview: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = React.useState(initial);
  const [config, setConfig] = React.useState(initial);
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("Places");
  const [placing, setPlacing] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [busy, startSaving] = React.useTransition();
  const model = React.useMemo(() => buildLiveMap(network, config), [network, config]);
  const dirty = React.useMemo(() => JSON.stringify(config) !== JSON.stringify(saved), [config, saved]);

  const change = (next: Partial<LiveMapConfig>) => {
    setMessage(null);
    setConfig((c) => ({ ...c, ...next }));
  };

  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Bookable cities and connections, whether or not they are hidden.
  const bookable = React.useMemo(() => {
    const cities = new Map(network.cities.map((c) => [c.id, c]));
    const used = new Set<string>();
    const pairs = new Map<string, { id: string; from: string; to: string }>();
    for (const r of network.routes) {
      if (!r.isActive || !cities.has(r.originCityId) || !cities.has(r.destinationCityId)) continue;
      if (r.originCityId === r.destinationCityId) continue;
      used.add(r.originCityId).add(r.destinationCityId);
      const id = pairKey(r.originCityId, r.destinationCityId);
      if (!pairs.has(id)) pairs.set(id, { id, from: r.originCityId, to: r.destinationCityId });
    }
    return { cities: [...used].map((id) => cities.get(id)!), pairs: [...pairs.values()] };
  }, [network]);
  const cityIds = React.useMemo(() => new Set(bookable.cities.map((c) => c.id)), [bookable]);

  /** States the map fills in with their capital, because nothing else on the map stands for them. */
  const capitals = React.useMemo(() => {
    if (!config.nationwide) return [];
    const taken = new Set(bookable.cities.map((c) => c.regionIso));
    return STATE_CAPITALS.filter((s) => !taken.has(s.iso));
  }, [bookable, config.nationwide]);
  const capitalIds = new Set(capitals.map((c) => capitalId(c.name)));
  const ownIds = config.places.map((p) => p.id).filter((id) => !cityIds.has(id) && !capitalIds.has(id));
  const placeIds = [...cityIds, ...ownIds, ...capitalIds];

  const placeOf = (id: string): MapPlaceInput | undefined => {
    const own = config.places.find((p) => p.id === id);
    if (own) return own;
    const capital = capitals.find((c) => capitalId(c.name) === id);
    if (capital) {
      const { iso, name, lat, lng } = capital;
      return { id, name, countryCode: "NG", regionIso: iso, lat, lng, served: true };
    }
    const city = bookable.cities.find((c) => c.id === id);
    return (
      city && {
        id: city.id,
        name: city.name,
        countryCode: city.countryCode,
        regionIso: city.regionIso || null,
        lat: city.lat,
        lng: city.lng,
        served: true,
      }
    );
  };
  const nameOf = (end: string) => (/^[A-Z]{2}$/.test(end) ? countryName(end) : (placeOf(end)?.name ?? end));

  /** Changes a place. The first change to a bookable city keeps a copy here; its route is untouched. */
  const edit = (id: string, next: Partial<MapPlaceInput>) => {
    const place = placeOf(id);
    if (!place) return;
    const updated = { ...place, ...next };
    const known = config.places.some((p) => p.id === id);
    change({ places: known ? config.places.map((p) => (p.id === id ? updated : p)) : [...config.places, updated] });
  };
  const add = (place: Omit<MapPlaceInput, "id">) => {
    const base = slug(place.name);
    let id = base;
    for (let n = 2; placeOf(id); n++) id = `${base}-${n}`;
    change({ places: [...config.places, { ...place, id }] });
    setPlacing(id);
  };
  const remove = (id: string) => {
    change({
      places: config.places.filter((p) => p.id !== id),
      links:
        cityIds.has(id) || capitalIds.has(id) ? config.links : config.links.filter((l) => l.from !== id && l.to !== id),
    });
    if (placing === id) setPlacing(null);
  };

  const publish = () =>
    startSaving(async () => {
      const result = await saveLiveMap(config);
      setMessage(result);
      if (result.ok) {
        setSaved(config);
        router.refresh();
      }
    });
  const reset = async () => {
    const sure = await confirmDialog({
      title: "Go back to the original map?",
      description:
        "Places and connections you added are removed, and everything hidden shows again. This is live straight away.",
      confirmLabel: "Use the original map",
      danger: true,
    });
    if (!sure) return;
    startSaving(async () => {
      const result = await resetLiveMap();
      setMessage(result);
      if (result.ok) window.location.reload();
    });
  };

  const active = placing ? placeOf(placing) : undefined;
  return (
    <div className="mx-auto max-w-[1480px] space-y-6">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <Globe aria-hidden className="size-6" />
        </span>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold">Live map</h2>
            <p className="mt-2 max-w-[62ch] text-sm text-[#c2d0ed]">
              The globe and the coverage map on the public site. Cities on an active route appear by themselves; add the
              places you are opening next.
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-[#efc273] focus-visible:outline-none"
          >
            See the site <ArrowUpRight aria-hidden className="size-4" />
          </Link>
        </div>
      </header>

      {preview ? (
        <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
          You can try everything here, but publishing needs a staff account and the database.
        </p>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <section
          aria-label="Preview"
          className="overflow-hidden rounded-[24px] bg-navy-950 p-4 text-white sm:p-6 xl:sticky xl:top-24"
        >
          <LiveMap
            model={model}
            selected={placing && model.cities.places.some((p) => p.id === placing) ? placing : null}
            still={Boolean(placing)}
            onPoint={
              active
                ? (lng, lat) => edit(active.id, { lng: Number(lng.toFixed(3)), lat: Number(lat.toFixed(3)) })
                : undefined
            }
          >
            <MapBase model={model} />
          </LiveMap>
          <p aria-live="polite" className="mt-4 min-h-10 text-sm text-white/80">
            {active
              ? `Click the map to move the pin for ${active.name}. Places outside this map sit at its edge and show in the right spot on the globe.`
              : "This is what visitors see. Choose a place to rename it or move its pin."}
          </p>
        </section>

        <section className="overflow-hidden rounded-[24px] border bg-card">
          <div role="group" aria-label="What to change" className="flex border-b p-2">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => {
                  setTab(t);
                  setPlacing(null);
                }}
                className="h-11 flex-1 rounded-xl text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-blue-700 aria-pressed:text-white"
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "Places" ? (
            <Places
              ids={placeIds}
              nationwide={config.nationwide}
              onNationwide={(nationwide) => change({ nationwide })}
              isOwn={(id) => ownIds.includes(id)}
              placeOf={placeOf}
              isBookable={(id) => cityIds.has(id)}
              isChanged={(id) => config.places.some((p) => p.id === id)}
              isHidden={(id) => config.hiddenPlaces.includes(id)}
              onHide={(id, hide) =>
                change({ hiddenPlaces: hide ? [...config.hiddenPlaces, id] : without(config.hiddenPlaces, id) })
              }
              open={placing}
              onOpen={setPlacing}
              onEdit={edit}
              onRemove={remove}
              onAdd={add}
              countries={countries}
              states={states}
            />
          ) : tab === "Connections" ? (
            <Connections
              config={config}
              change={change}
              pairs={bookable.pairs}
              nameOf={nameOf}
              ends={[
                ...placeIds.map((id) => {
                  const p = placeOf(id)!;
                  return { value: id, label: p.name, hint: countryName(p.countryCode), group: "Places" };
                }),
                ...[...new Set([...bookable.cities, ...config.places].map((p) => p.countryCode))].map((code) => ({
                  value: code,
                  label: countryName(code),
                  hint: "whole country",
                  group: "Countries",
                })),
              ]}
            />
          ) : (
            <div className="flex flex-col gap-6 p-5">
              <label className="flex items-center justify-between gap-4">
                <span>
                  <span className="block text-sm font-semibold">Move by itself</span>
                  <span className="block text-sm text-muted-foreground">
                    Planes and vans travel until a visitor chooses a place.
                  </span>
                </span>
                <Switch checked={config.autoplay} onCheckedChange={(autoplay) => change({ autoplay })} />
              </label>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Speed</legend>
                <div className="grid grid-cols-3 gap-2">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={config.speed === s.id}
                      onClick={() => change({ speed: s.id })}
                      className={TILE}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Button type="button" variant="outline" disabled={preview || busy} onClick={reset} className="self-start">
                Go back to the original map
              </Button>
            </div>
          )}

          <footer className="sticky bottom-0 flex flex-col gap-3 border-t bg-card p-4">
            <p
              aria-live="polite"
              className={cn("text-sm", message && !message.ok ? "font-medium text-danger" : "text-muted-foreground")}
            >
              {message?.message ??
                (dirty ? "Not published yet. Visitors still see the previous map." : "Visitors see this map.")}
            </p>
            <div className="flex gap-2">
              <Button type="button" disabled={!dirty || busy || preview} onClick={publish} className="flex-1">
                {busy ? "Publishing…" : "Publish changes"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!dirty || busy}
                onClick={() => {
                  setConfig(saved);
                  setPlacing(null);
                  setMessage(null);
                }}
              >
                Undo
              </Button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}

const TILE =
  "flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium outline-none hover:border-blue-700 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white";
const LIST = "max-h-[440px] divide-y overflow-y-auto border-y";

function Places({
  ids,
  nationwide,
  onNationwide,
  isOwn,
  placeOf,
  isBookable,
  isChanged,
  isHidden,
  onHide,
  open,
  onOpen,
  onEdit,
  onRemove,
  onAdd,
  countries,
  states,
}: {
  ids: string[];
  nationwide: boolean;
  onNationwide: (on: boolean) => void;
  /** Added here, so it can be removed. The others can only be hidden. */
  isOwn: (id: string) => boolean;
  placeOf: (id: string) => MapPlaceInput | undefined;
  isBookable: (id: string) => boolean;
  isChanged: (id: string) => boolean;
  isHidden: (id: string) => boolean;
  onHide: (id: string, hide: boolean) => void;
  open: string | null;
  onOpen: (id: string | null) => void;
  onEdit: (id: string, next: Partial<MapPlaceInput>) => void;
  onRemove: (id: string) => void;
  onAdd: (place: Omit<MapPlaceInput, "id">) => void;
  countries: MapRegion[];
  states: MapRegion[];
}) {
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");
  const [country, setCountry] = React.useState<string | null>("NG");
  const [state, setState] = React.useState<string | null>(null);
  const region = country === "NG" ? states.find((s) => s.code === state) : countries.find((c) => c.code === country);
  const ready = name.trim().length >= 2 && region;
  const options = (list: MapRegion[]): ComboboxOption[] => list.map((r) => ({ value: r.code, label: r.name }));

  // Bring the fields of the chosen place into view inside the list.
  const list = React.useRef<HTMLUListElement>(null);
  React.useEffect(() => {
    if (open) list.current?.querySelector(`[data-place="${open}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open]);

  return (
    <div className="flex flex-col">
      <div className="p-5">
        {adding ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ready || !country) return;
              onAdd({
                name: name.trim(),
                countryCode: country,
                regionIso: country === "NG" ? state : null,
                lat: region.lat,
                lng: region.lng,
                served: false,
              });
              setName("");
              setState(null);
              setAdding(false);
            }}
          >
            <Field label="City or place" required>
              {(p) => (
                <Input {...stripInvalid(p)} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
              )}
            </Field>
            <Field label="Country" required>
              {(p) => (
                <Combobox
                  id={p.id}
                  options={options(countries)}
                  value={country}
                  onChange={setCountry}
                  searchPlaceholder="Search countries"
                />
              )}
            </Field>
            {country === "NG" ? (
              <Field label="State" required hint="This is the state that lights up on the map.">
                {(p) => (
                  <Combobox
                    id={p.id}
                    options={options(states)}
                    value={state}
                    onChange={setState}
                    searchPlaceholder="Search states"
                  />
                )}
              </Field>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={!ready}>
                Add to the map
              </Button>
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button type="button" onClick={() => setAdding(true)} className="w-full">
            <Plus aria-hidden className="size-4" /> Add a place
          </Button>
        )}
        <label className="mt-4 flex items-center justify-between gap-4">
          <span className="text-sm">
            <span className="block font-semibold">Every state in Nigeria</span>
            <span className="block text-muted-foreground">
              Shows the capital of each state that has no city of its own.
            </span>
          </span>
          <Switch checked={nationwide} onCheckedChange={onNationwide} />
        </label>
      </div>

      <ul ref={list} className={LIST}>
        {ids.map((id) => {
          const place = placeOf(id);
          if (!place) return null;
          const editing = open === id;
          return (
            <li key={id} data-place={id} className={cn("px-5 py-3", editing && "bg-muted/50")}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-expanded={editing}
                  onClick={() => onOpen(editing ? null : id)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <MapPin
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0",
                      isBookable(id) ? "text-blue-700 dark:text-highlight" : "text-muted-foreground",
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{place.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {countryName(place.countryCode)},{" "}
                      {isBookable(id) ? "booked online" : place.served ? "price on request" : "coming soon"}
                    </span>
                  </span>
                </button>
                {!isOwn(id) ? (
                  <Switch
                    size="sm"
                    aria-label={`Show ${place.name}`}
                    checked={!isHidden(id)}
                    onCheckedChange={(on) => onHide(id, !on)}
                  />
                ) : (
                  <RemoveButton label={`Remove ${place.name}`} onClick={() => onRemove(id)} />
                )}
              </div>
              {editing ? (
                <div className="mt-3 grid grid-cols-2 gap-3 pb-2">
                  <Field label="Name" className="col-span-2">
                    {(p) => (
                      <Input
                        {...stripInvalid(p)}
                        value={place.name}
                        maxLength={60}
                        onChange={(e) => onEdit(id, { name: e.target.value })}
                      />
                    )}
                  </Field>
                  <Coordinate
                    label="Latitude"
                    value={place.lat}
                    min={-60}
                    max={80}
                    onChange={(lat) => onEdit(id, { lat })}
                  />
                  <Coordinate
                    label="Longitude"
                    value={place.lng}
                    min={-180}
                    max={180}
                    onChange={(lng) => onEdit(id, { lng })}
                  />
                  {isOwn(id) ? (
                    <label className="col-span-2 flex items-center justify-between gap-4 rounded-xl border p-3">
                      <span className="text-sm">
                        <span className="block font-semibold">We deliver here now</span>
                        <span className="block text-muted-foreground">
                          Visitors can ask for a price. Off: it shows as coming soon.
                        </span>
                      </span>
                      <Switch checked={place.served} onCheckedChange={(served) => onEdit(id, { served })} />
                    </label>
                  ) : null}
                  {!isOwn(id) && isChanged(id) ? (
                    <button
                      type="button"
                      onClick={() => onRemove(id)}
                      className="col-span-2 justify-self-start text-sm font-semibold text-blue-700 hover:underline dark:text-highlight"
                    >
                      Use the original name and position
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Connections({
  config,
  change,
  pairs,
  nameOf,
  ends,
}: {
  config: LiveMapConfig;
  change: (next: Partial<LiveMapConfig>) => void;
  pairs: { id: string; from: string; to: string }[];
  nameOf: (end: string) => string;
  ends: ComboboxOption[];
}) {
  const [from, setFrom] = React.useState<string | null>(null);
  const [to, setTo] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<MapMode>("road");
  const [query, setQuery] = React.useState("");
  const exists =
    from && to
      ? pairs.some((p) => p.id === pairKey(from, to)) ||
        config.links.some((l) => pairKey(l.from, l.to) === pairKey(from, to))
      : false;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (a: string, b: string) => words.every((w) => `${nameOf(a)} ${nameOf(b)}`.toLowerCase().includes(w));

  return (
    <div className="flex flex-col">
      <form
        className="grid grid-cols-2 gap-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!from || !to || exists) return;
          change({ links: [...config.links, { from, to, mode }] });
          setTo(null);
        }}
      >
        <Field label="From">
          {(p) => (
            <Combobox
              id={p.id}
              options={ends.filter((o) => o.value !== to)}
              value={from}
              onChange={setFrom}
              searchPlaceholder="Search places"
            />
          )}
        </Field>
        <Field label="To">
          {(p) => (
            <Combobox
              id={p.id}
              options={ends.filter((o) => o.value !== from)}
              value={to}
              onChange={setTo}
              searchPlaceholder="Search places"
            />
          )}
        </Field>
        <fieldset className="col-span-2 grid grid-cols-3 gap-2">
          <legend className="mb-1.5 text-sm font-medium">Travels by</legend>
          {MAP_MODES.map((m) => {
            const Icon = MODE_ICON[m];
            return (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={TILE}>
                <Icon aria-hidden className="size-4" /> {MODE_NAME[m]}
              </button>
            );
          })}
        </fieldset>
        <Button type="submit" disabled={!from || !to || exists} className="col-span-2">
          <Plus aria-hidden className="size-4" /> Add connection
        </Button>
        <p className="col-span-2 text-sm text-muted-foreground">
          {exists
            ? "These two are already connected."
            : "Booking opens by itself once the route is active and priced in "}
          {exists ? null : (
            <>
              <Link href="/admin/routes" className="font-semibold text-blue-700 hover:underline dark:text-highlight">
                Routes &amp; rates
              </Link>
              .
            </>
          )}
        </p>
      </form>

      <div className="flex items-center gap-2 border-t px-5">
        <Search aria-hidden className="size-4 text-muted-foreground" />
        <input
          type="search"
          aria-label="Search connections"
          placeholder="Search connections"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      <ul className={LIST}>
        {config.links
          .filter((l) => matches(l.from, l.to))
          .map((l) => {
            const Icon = MODE_ICON[l.mode];
            const label = `${nameOf(l.from)} to ${nameOf(l.to)}`;
            return (
              <li key={pairKey(l.from, l.to)} className="flex min-h-14 items-center gap-3 px-5">
                <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
                <span className="text-xs text-muted-foreground">added here</span>
                <RemoveButton
                  label={`Remove ${label}`}
                  onClick={() => change({ links: config.links.filter((x) => x !== l) })}
                />
              </li>
            );
          })}
        {pairs
          .filter((p) => matches(p.from, p.to))
          .map((p) => {
            const label = `${nameOf(p.from)} to ${nameOf(p.to)}`;
            const hidden = config.hiddenLinks.includes(p.id);
            return (
              <li key={p.id} className="flex min-h-14 items-center gap-3 px-5">
                <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", hidden && "text-muted-foreground")}>
                  {label}
                </span>
                <Switch
                  size="sm"
                  aria-label={`Show ${label}`}
                  checked={!hidden}
                  onCheckedChange={(on) =>
                    change({ hiddenLinks: on ? without(config.hiddenLinks, p.id) : [...config.hiddenLinks, p.id] })
                  }
                />
              </li>
            );
          })}
      </ul>
    </div>
  );
}

/** Keeps what is typed, and only passes on a number in range. */
function Coordinate({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const [text, setText] = React.useState<string | null>(null);
  const shown = text ?? String(value);
  const n = Number(shown);
  const valid = shown.trim() !== "" && Number.isFinite(n) && n >= min && n <= max;
  return (
    <Field label={label} error={valid ? undefined : `Between ${min} and ${max}`}>
      {(p) => (
        <Input
          {...stripInvalid(p)}
          inputMode="decimal"
          value={shown}
          onChange={(e) => {
            setText(e.target.value);
            const next = Number(e.target.value);
            if (e.target.value.trim() !== "" && Number.isFinite(next) && next >= min && next <= max) onChange(next);
          }}
          onBlur={() => setText(null)}
        />
      )}
    </Field>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground outline-none hover:bg-muted hover:text-danger focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Trash2 aria-hidden className="size-4" />
    </button>
  );
}

const stripInvalid = <T extends { invalid: boolean }>({ invalid: _, ...rest }: T) => rest;
