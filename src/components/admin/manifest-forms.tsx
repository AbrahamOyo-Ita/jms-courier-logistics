"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { addManifestShipmentByTracking, createManifest, transitionManifest } from "@/server/actions/admin-hub";
import { offerManifestContract } from "@/server/actions/admin-dispatch";
import { majorToMinor } from "@/lib/finance/reconcile";
import { SelectField } from "@/components/ui/form-fields";

type Office = { id:string; name:string; city_id:string };
type City = { id:string; name:string };
type Partner = { id:string; name:string };

export function CreateManifestForm({offices,cities,partners}:{offices:Office[];cities:City[];partners:Partner[]}) {
  const router=useRouter();const [busy,setBusy]=React.useState(false);const [message,setMessage]=React.useState("");
  async function submit(data:FormData){setBusy(true);setMessage("");const result=await createManifest({originOfficeId:String(data.get("office")),destinationCityId:String(data.get("destination")),partnerOrgId:String(data.get("partner"))||undefined});setBusy(false);if(result.ok)router.push(`/admin/hub/manifests/${result.id}`);else setMessage(result.message);}
  return <form action={submit} className="grid gap-3 rounded-[24px] border bg-card p-5 sm:grid-cols-3 sm:p-6"><h3 className="font-display text-lg font-bold sm:col-span-3">Create manifest</h3><label className="text-sm font-medium">Origin office<SelectField name="office" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="">Choose office</option>{offices.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</SelectField></label><label className="text-sm font-medium">Destination city<SelectField name="destination" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="">Choose city</option>{cities.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</SelectField></label><label className="text-sm font-medium">Partner (optional)<SelectField name="partner" className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="">JMS operated</option>{partners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</SelectField></label><div className="flex items-center gap-3 sm:col-span-3"><button disabled={busy||offices.length===0} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{busy?"Creating…":"Create manifest"}</button>{message&&<p role="alert" className="text-sm text-red-700">{message}</p>}</div></form>;
}

export function ManifestActions({id,status,canLoad,canReceive}:{id:string;status:string;canLoad:boolean;canReceive:boolean}) {
  const router=useRouter();const [busy,setBusy]=React.useState(false);const [message,setMessage]=React.useState("");
  async function add(data:FormData){setBusy(true);setMessage("");const result=await addManifestShipmentByTracking({manifestId:id,trackingId:String(data.get("tracking")).trim().toUpperCase(),bagCode:String(data.get("bag"))});setBusy(false);setMessage(result.ok?"Shipment scanned into manifest.":result.message);if(result.ok)router.refresh();}
  async function move(next:"dispatched"|"received"){setBusy(true);setMessage("");const result=await transitionManifest({manifestId:id,next});setBusy(false);setMessage(result.ok?`Manifest ${next}.`:result.message);if(result.ok)router.refresh();}
  return <div className="space-y-4">{status==="open"&&canLoad&&<form action={add} className="grid gap-3 rounded-[24px] border bg-card p-5 sm:grid-cols-[1fr_1fr_auto]"><label className="text-sm font-medium">Scan tracking ID<input name="tracking" placeholder="JMS-NG-NG-000001" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono text-sm uppercase"/></label><label className="text-sm font-medium">Bag code (optional)<input name="bag" maxLength={60} className="mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm"/></label><button disabled={busy} className="h-11 self-end rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">Add scan</button></form>}<div className="flex flex-wrap items-center gap-3">{status==="open"&&canLoad&&<button type="button" disabled={busy} onClick={()=>void move("dispatched")} className="h-11 rounded-xl bg-[#071c45] px-5 text-sm font-bold text-white disabled:opacity-50">Dispatch manifest</button>}{status==="dispatched"&&canReceive&&<button type="button" disabled={busy} onClick={()=>void move("received")} className="h-11 rounded-xl bg-green-700 px-5 text-sm font-bold text-white disabled:opacity-50">Receive inbound manifest</button>}{message&&<p role="status" className="text-sm">{message}</p>}</div></div>;
}

/** Offer line-haul contracts for every shipment on the manifest to its partner company. */
export function ManifestContractForm({ id, partnerName, offered }: { id: string; partnerName: string; offered: number }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  function submit(data: FormData) {
    const commissionMinorPerShipment = majorToMinor(String(data.get("commission") ?? "0") || "0");
    if (commissionMinorPerShipment === null || commissionMinorPerShipment < 0) {
      setMessage({ ok: false, text: "Enter the commission as a number with up to two decimals." });
      return;
    }
    start(async () => {
      const r = await offerManifestContract({
        manifestId: id,
        commissionMinorPerShipment,
        currency: String(data.get("currency")),
        offerMinutes: Number(data.get("offer")),
      });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form action={submit} className="grid gap-3 rounded-[24px] border bg-card p-5 sm:grid-cols-[1fr_120px_160px_auto] sm:items-end sm:p-6">
      <div className="sm:col-span-4">
        <h3 className="font-display text-lg font-bold">Offer line-haul contract</h3>
        <p className="text-sm text-muted-foreground">
          {partnerName} gets one contract per shipment on this manifest, on its job board.
          {offered > 0 ? ` ${offered} already offered or accepted; offering again reassigns them.` : ""}
        </p>
      </div>
      <label className="text-sm font-medium">
        Commission per shipment
        <input name="commission" inputMode="decimal" placeholder="0.00" className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono" />
      </label>
      <label className="text-sm font-medium">
        Currency
        <SelectField name="currency" className="mt-1 h-11 w-full rounded-xl border bg-background px-3">
          <option>NGN</option>
          <option>GHS</option>
        </SelectField>
      </label>
      <label className="text-sm font-medium">
        Offer window
        <SelectField name="offer" defaultValue="240" className="mt-1 h-11 w-full rounded-xl border bg-background px-3">
          <option value="60">1 hour</option>
          <option value="240">4 hours</option>
          <option value="1440">24 hours</option>
          <option value="4320">3 days</option>
        </SelectField>
      </label>
      <button disabled={pending} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">
        {pending ? "Offering…" : "Offer contract"}
      </button>
      {message && (
        <p role="status" className={`text-sm sm:col-span-4 ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}
