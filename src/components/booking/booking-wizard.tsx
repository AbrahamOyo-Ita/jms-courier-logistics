"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { ArrowLeft, ArrowRight, PackagePlus, Plus, Trash2 } from "lucide-react";
import { bookingSchema, type BookingInput } from "@/lib/booking/schema";
import { formatMoney } from "@/lib/pricing/engine";
import { screenDescription, screeningOutcome } from "@/lib/screening/screen";
import type { ProhibitedItem } from "@/lib/screening/prohibited-items";
import { createBookingCheckout, priceBookingOptions, saveBookingDraft } from "@/server/actions/booking";
import { Stepper } from "@/components/ui/stepper";
import { HsCodeField } from "@/components/booking/hs-code-field";
import { DutiesNotice, KycRequiredNotice } from "@/components/booking/duties-notice";
import type { DutiesPayer, KycStatus } from "@/lib/customs/compliance";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

type City = { id: string; name: string; countryCode: string };
type Route = { originCityId: string; destinationCityId: string; tier: string };
type Price = { tier: string; label: string; amountMinor: number; currency: "NGN" | "GHS";
  breakdown: { lines: { code: string; label: string; amount: number }[]; total: number }; transitDaysMin: number; transitDaysMax: number };

type Compliance = { international: boolean; dutiesPayer: DutiesPayer; declaredMinor: number; kyc: { required: boolean; status: KycStatus; thresholdMinor: number | null } };

/** Declared value typed as a normal amount (e.g. 45000.50) and stored in minor units. */
function DeclaredValue({ form, parcel, item, currency }: { form: UseFormReturn<BookingInput>; parcel: number; item: number; currency: string }) {
  const name = `parcels.${parcel}.items.${item}.declaredValueMinor` as const;
  const minor = form.getValues(name);
  const [text, setText] = React.useState(minor ? (Number(minor) / 100).toFixed(2) : "");
  const id = `value-${parcel}-${item}`;
  return <div className="text-xs font-medium"><label htmlFor={id}>Declared value{currency ? ` (${currency})` : ""}, total for this line</label><input id={id} inputMode="decimal" value={text} placeholder="0.00" onChange={e => { setText(e.target.value); const n = Number(e.target.value.replace(/,/g, "")); form.setValue(name, Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0, { shouldDirty: true }); }} className={control} /></div>;
}

function ItemHsCode({ form, parcel, item }: { form: UseFormReturn<BookingInput>; parcel: number; item: number }) {
  const description = useWatch({ control: form.control, name: `parcels.${parcel}.items.${item}.description` as const }) ?? "";
  const value = useWatch({ control: form.control, name: `parcels.${parcel}.items.${item}.hsCode` as const }) ?? "";
  const id = `hs-${parcel}-${item}`;
  return <div className="text-xs font-medium"><label htmlFor={id}>HS code (optional, helps customs)</label><HsCodeField id={id} description={description} value={value} onChange={v => form.setValue(`parcels.${parcel}.items.${item}.hsCode`, v, { shouldDirty: true })} className={control} /></div>;
}

const steps = [
  { id: "origin", label: "Origin" }, { id: "destination", label: "Destination" },
  { id: "contacts", label: "Contacts" }, { id: "items", label: "Parcel" },
  { id: "service", label: "Service" }, { id: "review", label: "Review & pay" },
];
const emptyAddress = { name: "", phone: "", line1: "", line2: "", city: "", countryCode: "" };
const emptyItem = { description: "", category: "parcel", quantity: 1, declaredValueMinor: 0, hsCode: "" };
const emptyParcel = { quantity: 1, weightKg: 1, lengthCm: 20, widthCm: 20, heightCm: 20, items: [emptyItem] };
const control = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15";

function AddressFields({ form, prefix, title }: { form: UseFormReturn<BookingInput>; prefix: "pickupAddress" | "deliveryAddress"; title: string }) {
  return <fieldset className="rounded-2xl border p-4 sm:p-5"><legend className="px-1 font-display font-bold">{title}</legend><div className="grid gap-4 sm:grid-cols-2">
    {([ ["name","Contact name"],["phone","Phone (+country code)"],["line1","Street address"],["line2","Address line 2"],["city","City"] ] as const).map(([key,label]) => <label key={key} className={`block text-sm font-medium ${key === "line1" ? "sm:col-span-2" : ""}`}>{label}<input {...form.register(`${prefix}.${key}`)} placeholder={key === "phone" ? "+234…" : undefined} className={control} /></label>)}
  </div></fieldset>;
}

function ParcelFields({ form, index, onRemove, canRemove, prohibited, currency }: { form: UseFormReturn<BookingInput>; index: number; onRemove: () => void; canRemove: boolean; prohibited: ProhibitedItem[]; currency: string }) {
  const items = useFieldArray({ control: form.control, name: `parcels.${index}.items` as const });
  const description = useWatch({ control: form.control, name: `parcels.${index}.items.0.description` as const }) ?? "";
  const matches = screenDescription(description, prohibited);
  const outcome = screeningOutcome(matches);
  return <fieldset className="rounded-2xl border p-4 sm:p-5"><legend className="px-1 font-display font-bold">Parcel {index + 1}</legend>
    <div className="mb-4 flex justify-end">{canRemove && <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"><Trash2 className="size-3.5"/>Remove parcel</button>}</div>
    <div className="grid gap-3 sm:grid-cols-5">{([ ["quantity","Pieces"],["weightKg","Weight kg"],["lengthCm","Length cm"],["widthCm","Width cm"],["heightCm","Height cm"] ] as const).map(([key,label]) => <label key={key} className="text-xs font-medium">{label}<NumberInput min="0.01" step={key === "quantity" ? "1" : "0.01"} {...form.register(`parcels.${index}.${key}`, { valueAsNumber: true })} className={control}/></label>)}</div>
    <div className="mt-5 space-y-3"><p className="text-sm font-semibold">Declared contents</p>{items.fields.map((field, itemIndex) => <div key={field.id} className="rounded-xl bg-muted/50 p-3"><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium sm:col-span-2">Description<input {...form.register(`parcels.${index}.items.${itemIndex}.description`)} className={control} placeholder="Describe the item accurately" /></label><label className="text-xs font-medium">Category<input {...form.register(`parcels.${index}.items.${itemIndex}.category`)} className={control}/></label><label className="text-xs font-medium">Quantity<NumberInput min="1" step="1" {...form.register(`parcels.${index}.items.${itemIndex}.quantity`, { valueAsNumber: true })} className={control}/></label><DeclaredValue form={form} parcel={index} item={itemIndex} currency={currency} /><div className="sm:col-span-2"><ItemHsCode form={form} parcel={index} item={itemIndex} /></div></div>{items.fields.length > 1 && <button type="button" onClick={() => items.remove(itemIndex)} className="mt-3 text-xs font-semibold text-red-700">Remove item</button>}</div>)}<button type="button" onClick={() => items.append({ ...emptyItem })} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"><Plus className="size-4"/>Add item</button></div>
    {outcome !== "clear" && <p role="alert" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{outcome === "prohibited" ? "This item cannot be shipped." : "This item needs staff review before payment."} {matches[0]?.category}</p>}
  </fieldset>;
}

export function BookingWizard({ cities, routes, prohibited, draft, organizationId }: { cities: City[]; routes: Route[]; prohibited: ProhibitedItem[]; draft?: { id: string; data: Partial<BookingInput> } | null; organizationId?: string }) {
  const reduce = useReducedMotion();
  const [step, setStep] = React.useState(0);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [prices, setPrices] = React.useState<Price[]>([]);
  const [draftId, setDraftId] = React.useState(draft?.id);
  const [consent, setConsent] = React.useState(false);
  const [compliance, setCompliance] = React.useState<Compliance | null>(null);
  const [dutiesOk, setDutiesOk] = React.useState(false);
  const form = useForm<BookingInput>({ defaultValues: {
    originCityId: "", destinationCityId: "", serviceTier: "standard", handover: "pickup",
    organizationId,
    pickupAddress: { ...emptyAddress }, deliveryAddress: { ...emptyAddress }, receiverEmail: "",
    parcels: [{ ...emptyParcel, items: [{ ...emptyItem }] }],
    ...draft?.data,
  } });
  const parcels = useFieldArray({ control: form.control, name: "parcels" });
  const values = useWatch({ control: form.control });
  const originId = values.originCityId ?? "";
  const destinationId = values.destinationCityId ?? "";
  const selectedPrice = prices.find(p => p.tier === values.serviceTier);
  const destinations = cities.filter(c => routes.some(r => r.originCityId === originId && r.destinationCityId === c.id));
  const originCountry = cities.find(c => c.id === originId)?.countryCode ?? "";
  const currency = originCountry === "GH" ? "GHS" : originCountry ? "NGN" : "";
  const availableTiers = [...new Set(routes.filter(r => r.originCityId === originId && r.destinationCityId === destinationId).map(r => r.tier))];

  React.useEffect(() => {
    const timer = setTimeout(async () => {
      const result = await saveBookingDraft({ id: draftId, data: form.getValues() });
      if (result?.id && !draftId) setDraftId(result.id);
    }, 1800);
    return () => clearTimeout(timer);
  }, [values, draftId, form]);

  React.useEffect(() => {
    const country = cities.find(c => c.id === originId)?.countryCode ?? "";
    form.setValue("pickupAddress.countryCode", country);
  }, [originId, cities, form]);
  React.useEffect(() => {
    const country = cities.find(c => c.id === destinationId)?.countryCode ?? "";
    form.setValue("deliveryAddress.countryCode", country);
  }, [destinationId, cities, form]);

  async function next() {
    setMessage("");
    const fields: (keyof BookingInput)[][] = [["originCityId","handover"],["destinationCityId"],
      ["pickupAddress","deliveryAddress","receiverEmail"],["parcels"],["serviceTier"]];
    if (step < 5 && !(await form.trigger(fields[step]!))) {
      setMessage("Complete the required details before continuing."); return;
    }
    if (step === 3) {
      const hasRestricted = form.getValues("parcels").some(p => p.items.some(item => screeningOutcome(screenDescription(item.description, prohibited)) !== "clear"));
      if (hasRestricted) { setMessage("Remove prohibited or restricted items before checkout."); return; }
      setBusy(true);
      const result = await priceBookingOptions({ originCityId: originId, destinationCityId: destinationId, parcels: form.getValues("parcels"), organizationId });
      setBusy(false);
      if (!result.ok) { setMessage(result.message); return; }
      setPrices(result.options);
      setCompliance(result.compliance);
      form.setValue("serviceTier", result.options[0]!.tier as BookingInput["serviceTier"]);
    }
    setStep(s => Math.min(s + 1, 5));
  }

  async function pay() {
    setMessage("");
    if (compliance?.kyc.required) { setMessage("Complete the identity check before paying."); return; }
    if (compliance?.international && !dutiesOk) { setMessage("Accept the duties and taxes notice to continue."); return; }
    if (!consent) { setMessage("Accept the terms to continue."); return; }
    const parsed = bookingSchema.safeParse({ ...form.getValues(), draftId, termsAccepted: true, dutiesAccepted: compliance?.international ? dutiesOk : undefined });
    if (!parsed.success) { setMessage("Review the booking details and complete any missing fields."); return; }
    setBusy(true);
    const result = await createBookingCheckout(parsed.data);
    setBusy(false);
    if (!result.ok) { setMessage(result.message); return; }
    window.location.assign(result.url);
  }

  return <div className="mx-auto max-w-7xl space-y-6 pb-24 md:pb-8"><header className="relative overflow-hidden rounded-[30px] bg-[#071c45] p-6 text-white sm:p-8"><div className="absolute -right-16 -top-20 size-72 rounded-full bg-blue-500/20 blur-3xl"/><div className="relative flex items-center gap-4"><span className="grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><PackagePlus className="size-6"/></span><div><h2 className="font-display text-2xl font-bold sm:text-3xl">Send a package</h2><p className="mt-1 text-sm text-[#c2d0ed]">A guided booking from route to payment. Your progress saves automatically.</p></div></div></header><Stepper steps={steps} current={step} onStepClick={setStep}/><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_290px]"><div className="min-w-0 rounded-[26px] border bg-card p-5 shadow-sm sm:p-7"><AnimatePresence mode="wait"><motion.div key={step} initial={reduce ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -12 }} transition={{ duration: .2 }} className="space-y-5">
    {step === 0 && <><div><h3 className="font-display text-xl font-bold">Where is it leaving from?</h3><p className="mt-1 text-sm text-muted-foreground">Choose a city we currently serve.</p></div><label className="block text-sm font-medium">Origin city<SelectField name="originCityId" value={values.originCityId ?? ""} onChange={e => { form.setValue("originCityId", e.target.value, { shouldDirty: true }); form.setValue("destinationCityId", "", { shouldDirty: true }); setPrices([]); }} className={control}><option value="">Choose a city</option>{cities.filter(c => routes.some(r => r.originCityId === c.id)).map(c => <option key={c.id} value={c.id}>{c.name}, {c.countryCode}</option>)}</SelectField></label><fieldset><legend className="mb-2 text-sm font-medium">How will you hand it over?</legend><div className="flex flex-wrap gap-2">{(["pickup","drop_off"] as const).map(mode => <label key={mode} className={`cursor-pointer rounded-xl border px-4 py-3 text-sm ${values.handover === mode ? "border-blue-700 bg-blue-50 text-blue-800 dark:bg-blue-950" : ""}`}><input type="radio" value={mode} {...form.register("handover")} className="mr-2"/>{mode === "pickup" ? "Collect from address" : "Drop off at a JMS office"}</label>)}</div></fieldset></>}
    {step === 1 && <><h3 className="font-display text-xl font-bold">Where is it going?</h3><label className="block text-sm font-medium">Destination city<SelectField name="destinationCityId" value={values.destinationCityId ?? ""} onChange={e => { form.setValue("destinationCityId", e.target.value, { shouldDirty: true }); setPrices([]); }} className={control}><option value="">Choose a destination</option>{destinations.map(c => <option key={c.id} value={c.id}>{c.name}, {c.countryCode}</option>)}</SelectField></label>{destinations.length === 0 && <p className="text-sm text-muted-foreground">No destinations are open from this origin. Choose another city or ask JMS about a new route.</p>}</>}
    {step === 2 && <><div><h3 className="font-display text-xl font-bold">Who is sending and receiving?</h3><p className="mt-1 text-sm text-muted-foreground">Use an address where the parcel can be collected or delivered.</p></div><AddressFields form={form} prefix="pickupAddress" title="Sender and pickup"/><AddressFields form={form} prefix="deliveryAddress" title="Receiver and delivery"/><label className="block text-sm font-medium">Receiver email (optional)<input type="email" {...form.register("receiverEmail")} className={control}/></label></>}
    {step === 3 && <><div><h3 className="font-display text-xl font-bold">What is inside?</h3><p className="mt-1 text-sm text-muted-foreground">Measure each parcel and describe every item. Restricted goods are screened before payment.</p></div>{parcels.fields.map((p,i) => <ParcelFields key={p.id} form={form} index={i} canRemove={parcels.fields.length > 1} onRemove={() => parcels.remove(i)} prohibited={prohibited} currency={currency}/>)}<button type="button" onClick={() => parcels.append({ ...emptyParcel, items: [{ ...emptyItem }] })} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold text-blue-700 dark:text-highlight hover:bg-muted"><Plus className="size-4"/>Add another parcel</button></>}
    {step === 4 && <><div><h3 className="font-display text-xl font-bold">Choose your service</h3><p className="mt-1 text-sm text-muted-foreground">Prices use the current approved rate card and your declared measurements.</p></div>{prices.filter(p => availableTiers.includes(p.tier)).map(p => <label key={p.tier} className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 ${values.serviceTier === p.tier ? "border-blue-700 bg-blue-50 dark:bg-blue-950/40" : ""}`}><input type="radio" value={p.tier} {...form.register("serviceTier")} /><span className="min-w-0 flex-1"><strong className="block capitalize">{p.label}</strong><span className="text-xs text-muted-foreground">Estimated {p.transitDaysMin}–{p.transitDaysMax} days</span></span><strong className="font-mono text-sm">{formatMoney(p.amountMinor,p.currency)}</strong></label>)}</>}
    {step === 5 && <><div><h3 className="font-display text-xl font-bold">Review and pay</h3><p className="mt-1 text-sm text-muted-foreground">Your price is locked for 30 minutes when checkout opens. Tracking starts after the payment provider confirms the charge.</p></div><div className="rounded-2xl bg-muted/60 p-5 text-sm"><p><strong>Route:</strong> {cities.find(c=>c.id===originId)?.name} → {cities.find(c=>c.id===destinationId)?.name}</p><p className="mt-2"><strong>Service:</strong> {selectedPrice?.label}</p><p className="mt-2"><strong>Parcels:</strong> {form.getValues("parcels").length}</p><p className="mt-2"><strong>Recipient:</strong> {form.getValues("deliveryAddress.name")}</p><div className="mt-4 border-t pt-3">{selectedPrice?.breakdown.lines.map(line => <div key={line.code} className="flex justify-between gap-3 py-1"><span>{line.label}</span><span className="font-mono">{formatMoney(line.amount,selectedPrice.currency)}</span></div>)}<div className="mt-2 flex justify-between border-t pt-3 font-bold"><span>Total</span><span className="font-mono">{selectedPrice ? formatMoney(selectedPrice.amountMinor,selectedPrice.currency) : "—"}</span></div></div></div>{compliance?.kyc.required && selectedPrice && <KycRequiredNotice status={compliance.kyc.status} thresholdMinor={compliance.kyc.thresholdMinor} currency={selectedPrice.currency} returnTo={organizationId ? "/biz/shipments/new" : "/app/ship/new"} />}{compliance?.international && <DutiesNotice payer={compliance.dutiesPayer} declaredMinor={compliance.declaredMinor} currency={selectedPrice?.currency} accepted={dutiesOk} onAcceptedChange={setDutiesOk} />}<label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1 size-4"/>I accept the JMS shipping terms and confirm the declaration is accurate.</label><p className="text-xs text-muted-foreground">Checkout opens with {selectedPrice?.currency === "GHS" ? "Flutterwave" : "Paystack"}. JMS never sees your card details.</p></>}
  </motion.div></AnimatePresence>{message && <p role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{message}</p>}<div className="mt-7 flex justify-between gap-3 border-t pt-5"><button type="button" onClick={() => { setMessage(""); setStep(s=>Math.max(0,s-1)); }} disabled={step===0||busy} className="inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold disabled:opacity-40"><ArrowLeft className="size-4"/>Back</button><button type="button" disabled={busy || (step===5 && Boolean(compliance?.kyc.required))} onClick={() => void (step===5 ? pay() : next())} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50">{busy ? "Working…" : step===5 ? "Continue to payment" : "Continue"}<ArrowRight className="size-4"/></button></div></div><aside className="h-fit rounded-[24px] border bg-card p-5 shadow-sm lg:sticky lg:top-24"><p className="text-xs font-bold tracking-widest text-blue-700 dark:text-highlight uppercase">Your shipment</p><p className="mt-3 font-display text-lg font-bold">{originId ? cities.find(c=>c.id===originId)?.name : "Origin"} → {destinationId ? cities.find(c=>c.id===destinationId)?.name : "Destination"}</p><p className="mt-2 text-sm text-muted-foreground">{values.parcels?.length ?? 1} parcel{values.parcels?.length===1 ? "" : "s"} · {values.handover === "drop_off" ? "Office drop-off" : "Pickup"}</p><p className="mt-5 border-t pt-4 font-display text-2xl font-bold">{selectedPrice ? formatMoney(selectedPrice.amountMinor,selectedPrice.currency) : "Price pending"}</p><p className="mt-1 text-xs text-muted-foreground">Final price uses the approved rate for this route.</p></aside></div></div>;
}
