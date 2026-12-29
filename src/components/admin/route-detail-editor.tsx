"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Route as RouteIcon, Save, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { calculatePrice, formatMoney, type RateCard } from "@/lib/pricing/engine";
import { createRateDraft, publishRateDraft, updateAdminRoute } from "@/server/actions/admin-routes";
import { fromLagosInput, toLagosInput } from "@/lib/dates/calendar";
import { DateTimeField, SelectField } from "@/components/ui/form-fields";

export type RateRow = { id: string; version: number; currency: "NGN" | "GHS"; basis: "weight" | "cbm";
  base_rate: number; per_unit_rate: number; route_rate_multiplier_bps: number; volumetric_divisor: number;
  fuel_surcharge_bps: number; customs_handling_fee: number; margin_bps: number; min_charge: number;
  effective_from: string; effective_to: string | null; is_published: boolean; placeholder: boolean };
export type RouteDetail = { id: string; origin_city_id: string; destination_city_id: string; service_tier: string;
  is_active: boolean; transit_days_min: number; transit_days_max: number; requires_customs: boolean; notes: string | null };
const input = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-500";

export function RouteDetailEditor({ route, originName, destinationName, currency, cards }: { route: RouteDetail; originName: string; destinationName: string; currency: "NGN" | "GHS"; cards: RateRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [rateForm, setRateForm] = React.useState({ basis: "weight", baseRate: "0", perUnitRate: "0", minCharge: "0",
    customsHandlingFee: "0", routeRateMultiplierBps: "10000", volumetricDivisor: route.service_tier === "road" || route.service_tier === "standard" ? "4000" : "5000",
    fuelSurchargeBps: "0", marginBps: "0", effectiveFrom: toLagosInput(Date.now()+60_000),
    sampleKg: "1", sampleLength: "20", sampleWidth: "20", sampleHeight: "20" });
  const set = (name: keyof typeof rateForm, value: string) => setRateForm(v => ({ ...v, [name]: value }));
  const preview = React.useMemo(() => {
    try {
      const card: RateCard = { currency, basis: rateForm.basis as "weight" | "cbm",
        baseRate: Math.round(Number(rateForm.baseRate)*100), perUnitRate: Math.round(Number(rateForm.perUnitRate)*100),
        minCharge: Math.round(Number(rateForm.minCharge)*100), customsHandlingFee: Math.round(Number(rateForm.customsHandlingFee)*100),
        routeRateMultiplierBps: Number(rateForm.routeRateMultiplierBps), volumetricDivisor: Number(rateForm.volumetricDivisor),
        fuelSurchargeBps: Number(rateForm.fuelSurchargeBps), marginBps: Number(rateForm.marginBps) };
      return calculatePrice({ card, international: route.requires_customs, parcels: [{ actualKg: Number(rateForm.sampleKg),
        lengthCm: Number(rateForm.sampleLength), widthCm: Number(rateForm.sampleWidth), heightCm: Number(rateForm.sampleHeight) }] });
    } catch { return null; }
  }, [rateForm, currency, route.requires_customs]);

  async function updateRoute(formData: FormData) {
    setBusy(true); setMessage("");
    const result = await updateAdminRoute({ id: route.id, isActive: formData.get("isActive") === "on",
      transitDaysMin: Number(formData.get("min")), transitDaysMax: Number(formData.get("max")),
      notes: String(formData.get("notes") ?? "") });
    setBusy(false); setMessage(result.ok ? "Route updated." : result.message);
    if (result.ok) router.refresh();
  }
  async function saveRate() {
    setBusy(true); setMessage("");
    const effectiveFrom = fromLagosInput(rateForm.effectiveFrom);
    if (!effectiveFrom) { setBusy(false); setMessage("Choose a valid effective date."); return; }
    const result = await createRateDraft({ routeId: route.id, currency, basis: rateForm.basis,
      baseRate: rateForm.baseRate, perUnitRate: rateForm.perUnitRate, minCharge: rateForm.minCharge,
      customsHandlingFee: rateForm.customsHandlingFee,
      routeRateMultiplierBps: Number(rateForm.routeRateMultiplierBps), volumetricDivisor: Number(rateForm.volumetricDivisor),
      fuelSurchargeBps: Number(rateForm.fuelSurchargeBps), marginBps: Number(rateForm.marginBps),
      effectiveFrom });
    setBusy(false); setMessage(result.ok ? "New rate draft saved. Review it below before publishing." : result.message);
    if (result.ok) router.refresh();
  }
  async function publish(id: string) {
    setBusy(true); setMessage("");
    const result = await publishRateDraft(id);
    setBusy(false); setMessage(result.ok ? "Rate published. Checkout can now use it on its effective date." : result.message);
    if (result.ok) router.refresh();
  }
  return <div className="mx-auto max-w-6xl space-y-6"><Link href="/admin/routes" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-highlight hover:underline"><ArrowLeft className="size-4"/>All routes</Link><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><RouteIcon className="size-6"/></span><h2 className="font-display text-2xl font-bold sm:text-3xl">{originName} → {destinationName}</h2><p className="mt-2 text-sm capitalize text-[#c2d0ed]">{route.service_tier.replaceAll("_"," ")} · {route.requires_customs ? "International" : "Domestic"}</p></header>
    {message && <p role="status" className="rounded-xl border bg-card p-4 text-sm">{message}</p>}
    <form action={updateRoute} className="grid gap-4 rounded-[24px] border bg-card p-6 sm:grid-cols-3"><h3 className="font-display text-lg font-bold sm:col-span-3">Serviceability</h3><label className="text-sm font-medium">Minimum transit days<input name="min" type="number" min="0" defaultValue={route.transit_days_min} className={input}/></label><label className="text-sm font-medium">Maximum transit days<input name="max" type="number" min="0" defaultValue={route.transit_days_max} className={input}/></label><label className="flex items-center gap-3 self-end rounded-xl border px-4 py-3 text-sm font-medium"><input name="isActive" type="checkbox" defaultChecked={route.is_active} className="size-4"/>Route active</label><label className="text-sm font-medium sm:col-span-3">Internal notes<textarea name="notes" defaultValue={route.notes ?? ""} maxLength={1000} className="mt-1 min-h-20 w-full rounded-xl border bg-background p-3"/></label><button disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"><Save className="size-4"/>Save route</button></form>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(270px,1fr)]"><section className="rounded-[24px] border bg-card p-6"><h3 className="font-display text-lg font-bold">New rate version</h3><p className="mt-1 text-xs text-muted-foreground">Amounts are in {currency} major units. Published versions cannot be edited.</p><div className="mt-5 grid gap-3 sm:grid-cols-2">{([ ["baseRate","Base rate"],["perUnitRate","Per kg or CBM"],["minCharge","Minimum charge"],["customsHandlingFee","Customs handling"] ] as const).map(([key,label])=><label key={key} className="text-xs font-medium">{label}<input type="number" min="0" step="0.01" value={rateForm[key]} onChange={e=>set(key,e.target.value)} className={input}/></label>)}<label className="text-xs font-medium">Pricing basis<SelectField value={rateForm.basis} onChange={e=>set("basis",e.target.value)} className={input}><option value="weight">Per kg</option><option value="cbm">Per CBM</option></SelectField></label>{([ ["routeRateMultiplierBps","Route multiplier (bps)"],["volumetricDivisor","Volumetric divisor"],["fuelSurchargeBps","Fuel surcharge (bps)"],["marginBps","Margin (bps)"] ] as const).map(([key,label])=><label key={key} className="text-xs font-medium">{label}<input type="number" min="0" step="1" value={rateForm[key]} onChange={e=>set(key,e.target.value)} className={input}/></label>)}<label className="text-xs font-medium">Effective from<DateTimeField value={rateForm.effectiveFrom} onChange={e=>set("effectiveFrom",e.target.value)} className="mt-1"/></label></div><button type="button" disabled={busy || !preview} onClick={()=>void saveRate()} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"><Save className="size-4"/>Save draft</button></section><aside className="h-fit rounded-[24px] border bg-card p-6 lg:sticky lg:top-24"><p className="text-xs font-bold tracking-widest text-blue-700 dark:text-highlight uppercase">Price preview</p><p className="mt-1 text-sm text-muted-foreground">Test a sample parcel before publishing.</p><div className="mt-4 grid grid-cols-2 gap-2">{([ ["sampleKg","Weight kg"],["sampleLength","Length cm"],["sampleWidth","Width cm"],["sampleHeight","Height cm"] ] as const).map(([key,label])=><label key={key} className="text-xs font-medium">{label}<input type="number" min="0.01" step="0.01" value={rateForm[key]} onChange={e=>set(key,e.target.value)} className={input}/></label>)}</div>{preview ? <><div className="mt-5 space-y-2 border-t pt-4">{preview.lines.map(line=><div key={line.code} className="flex justify-between gap-2 text-xs"><span>{line.label}</span><span className="font-mono">{formatMoney(line.amount,currency)}</span></div>)}</div><p className="mt-4 flex justify-between border-t pt-3 font-display text-lg font-bold"><span>Total</span><span>{formatMoney(preview.total,currency)}</span></p></> : <p className="mt-5 text-sm text-muted-foreground">Enter valid sample dimensions and rates.</p>}</aside></div>
    <section className="rounded-[24px] border bg-card p-6"><h3 className="font-display text-lg font-bold">Rate history</h3><div className="mt-4 divide-y">{cards.map(card=><div key={card.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold">Version {card.version} · {formatMoney(card.base_rate,card.currency)} base</p><p className="mt-1 text-xs text-muted-foreground">From {new Date(card.effective_from).toLocaleString("en-GB")}{card.effective_to ? ` to ${new Date(card.effective_to).toLocaleString("en-GB")}` : ""}</p></div><div className="flex items-center gap-2">{card.placeholder && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">Placeholder</span>}{card.is_published ? <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800"><CheckCircle2 className="size-3"/>Published</span> : !card.placeholder ? <button type="button" onClick={()=>void publish(card.id)} disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-xl border px-3 text-xs font-bold text-blue-700 dark:text-highlight disabled:opacity-50"><ShieldCheck className="size-3.5"/>Publish</button> : null}</div></div>)}{cards.length===0 && <p className="py-8 text-sm text-muted-foreground">No rate versions yet.</p>}</div></section></div>;
}
