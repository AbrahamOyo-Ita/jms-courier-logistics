"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Ruler, ShieldCheck } from "lucide-react";
import { recordContentCheck, recordHubMeasurement, uploadHubPhoto } from "@/server/actions/admin-hub";
import { formatMoney } from "@/lib/pricing/engine";
import { CameraCapture } from "@/components/ui/camera-capture";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

type Parcel = { id: string; quantity: number; actual_grams: number; length_mm: number; width_mm: number; height_mm: number };
const input = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";

export function HubChecks({ shipmentId, parcels }: { shipmentId: string; parcels: Parcel[] }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [photo, setPhoto] = React.useState<Blob | null>(null);
  async function measure(data: FormData) {
    setBusy(true); setMessage("");
    const result = await recordHubMeasurement({ shipmentId, parcelId: String(data.get("parcelId")),
      actualKg:Number(data.get("actualKg")),lengthCm:Number(data.get("lengthCm")),
      widthCm:Number(data.get("widthCm")),heightCm:Number(data.get("heightCm")),reason:String(data.get("reason")) });
    setBusy(false);
    setMessage(result.ok ? settlementMessage(result) : result.message);
    if (result.ok) router.refresh();
  }
  async function check(data: FormData) {
    setBusy(true); setMessage("");
    let photoPath: string | undefined;
    if (photo) {
      const body = new FormData();
      body.set("shipmentId",shipmentId);
      body.set("photo",new File([photo],"hub-check.webp",{type:photo.type}));
      const uploaded = await uploadHubPhoto(body);
      if (!uploaded.ok) { setBusy(false); setMessage(uploaded.message); return; }
      photoPath = uploaded.path;
    }
    const result = await recordContentCheck({shipmentId,outcome:String(data.get("outcome")),
      note:String(data.get("note")),photoPath});
    setBusy(false); setMessage(result.ok ? "Content verification recorded." : result.message);
    if (result.ok) {setPhoto(null); router.refresh();}
  }
  return <div className="grid gap-4 lg:grid-cols-2"><section className="rounded-[24px] border bg-card p-5 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-blue-100 text-blue-700"><Ruler className="size-5"/></span><div><h3 className="font-display text-lg font-bold">Weigh and measure</h3><p className="text-xs text-muted-foreground">Compare counter measurements with the locked price.</p></div></div>{parcels.length ? <form action={measure} className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium sm:col-span-2">Parcel<SelectField name="parcelId" className={input}>{parcels.map((p,i)=><option key={p.id} value={p.id}>Parcel {i+1} · {p.quantity} piece{p.quantity===1?"":"s"}</option>)}</SelectField></label>{([ ["actualKg","Weight kg"],["lengthCm","Length cm"],["widthCm","Width cm"],["heightCm","Height cm"] ] as const).map(([key,label])=><label key={key} className="text-sm font-medium">{label}<NumberInput name={key} min="0.01" step="0.01" required defaultValue={key==="actualKg" ? parcels[0]!.actual_grams/1000 : key==="lengthCm" ? parcels[0]!.length_mm/10 : key==="widthCm" ? parcels[0]!.width_mm/10 : parcels[0]!.height_mm/10} className={input}/></label>)}<label className="text-sm font-medium sm:col-span-2">Reason or note<textarea name="reason" minLength={3} maxLength={1000} required className="mt-1 min-h-20 w-full rounded-xl border bg-background p-3"/></label><button disabled={busy} className="h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">Record measurement</button></form> : <p className="mt-5 text-sm text-muted-foreground">No parcel declaration is attached to this shipment.</p>}</section><section className="rounded-[24px] border bg-card p-5 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-blue-100 text-blue-700"><ShieldCheck className="size-5"/></span><div><h3 className="font-display text-lg font-bold">Verify contents</h3><p className="text-xs text-muted-foreground">Record whether the declaration matches the parcel.</p></div></div><form action={check} className="mt-5 space-y-3"><label className="block text-sm font-medium">Outcome<SelectField name="outcome" className={input}><option value="matched">Matches declaration</option><option value="discrepancy">Discrepancy</option><option value="rejected">Rejected</option></SelectField></label><label className="block text-sm font-medium">Verification note<textarea name="note" minLength={3} maxLength={1000} required className="mt-1 min-h-20 w-full rounded-xl border bg-background p-3"/></label><div><p className="mb-2 flex items-center gap-1 text-sm font-medium"><Camera className="size-4"/>Photo (optional)</p><CameraCapture onCapture={setPhoto} label="Take contents photo"/>{photo && <p className="mt-1 text-xs text-green-700">Photo ready to upload</p>}</div><button disabled={busy} className="h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">Record check</button></form></section>{message && <p role="status" className="rounded-xl border bg-card p-4 text-sm lg:col-span-2">{message}</p>}</div>;
}

function settlementMessage(r:{settlement:"charge"|"refund"|"manual"|"none"|"failed";settlementAmountMinor:number;currency:"NGN"|"GHS"}){
  const amount=formatMoney(r.settlementAmountMinor,r.currency);
  switch(r.settlement){
    case "charge": return `Measurement recorded. The customer now owes ${amount}; a balance payment request is on their shipment page. If they booked at the counter, finance records the payment under Refunds.`;
    case "refund": return `Measurement recorded. A refund of ${amount} is waiting for finance approval.`;
    case "manual": return `Measurement recorded. ${amount} is owed back to the customer; finance must settle it manually (no card payment to refund).`;
    case "none": return "Measurement recorded. Nothing further to pay or refund.";
    default: return "Measurement recorded, but the price adjustment could not be opened. Tell finance.";
  }
}
