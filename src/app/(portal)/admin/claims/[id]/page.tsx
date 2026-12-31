import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { ClaimDecision, type ClaimRow } from "@/components/admin/claims-board";
import { ClaimPayout } from "@/components/admin/finance/claim-payout";
import { CLAIM_BUCKET } from "@/lib/support/cases";
import { isCounterMethod, isRefundable } from "@/lib/payments/counter";

export default async function Page({params}:{params:Promise<{id:string}>}){
  const session=await requireStaffPage(["super_admin","support_agent","finance_officer"]);
  if(session.kind!=="user"||!adminConfigured())notFound();
  const scope=await getAdminScope();const db=adminDb();
  const {data:claim}=await db.from("claims").select("id,shipment_id,kind,status,description,claimed_amount_minor,approved_amount_minor,currency,decision_note,created_at").eq("id",(await params).id).maybeSingle();
  if(!claim)notFound();
  const {data:shipment}=await db.from("shipments").select("tracking_id,origin_city_id").eq("id",claim.shipment_id).maybeSingle();
  if(!shipment||!scope.available||(scope.originCities&&!scope.originCities.includes(shipment.origin_city_id)))notFound();
  const [{data:payment},{data:refunds}]=await Promise.all([
    db.from("payments").select("id,provider,status,amount_minor,currency").eq("shipment_id",claim.shipment_id).maybeSingle(),
    db.from("refunds").select("id,status,amount_minor,currency,created_at").eq("claim_id",claim.id).order("created_at",{ascending:false}),
  ]);
  let refundable=false;
  if(payment&&payment.status==="verified"&&isRefundable(payment.provider)&&payment.currency===claim.currency){
    const {data:used}=await db.from("refunds").select("amount_minor").eq("payment_id",payment.id).in("status",["requested","processing","completed"]);
    const left=Number(payment.amount_minor)-(used??[]).reduce((n,r)=>n+Number(r.amount_minor),0);
    refundable=Number(claim.approved_amount_minor??0)>0&&Number(claim.approved_amount_minor)<=left;
  }
  const {data:evidence}=await db.from("claim_evidence").select("id,storage_path,content_type,created_at").eq("claim_id",claim.id).order("created_at");
  const files=await Promise.all((evidence??[]).map(async e=>({...e,url:(await db.storage.from(CLAIM_BUCKET).createSignedUrl(e.storage_path,600)).data?.signedUrl??null})));
  const canPay=session.user.roles.some(r=>r==="super_admin"||r==="finance_officer");
  return <div className="space-y-6">
    <ClaimDecision claim={{...claim,tracking_id:shipment.tracking_id} as ClaimRow}/>
    <section className="mx-auto max-w-4xl rounded-[24px] border bg-card p-6"><h3 className="font-display text-lg font-bold">Customer evidence ({files.length})</h3>
      {files.length?<ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{files.map(f=><li key={f.id}><a href={f.url??"#"} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border text-xs">
        {/* Short-lived signed URL to a private file: next/image can't optimise it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {f.url&&f.content_type.startsWith("image/")?<img src={f.url} alt="Evidence" className="aspect-square w-full object-cover"/>:<span className="grid aspect-square place-items-center p-2 text-center">PDF document</span>}</a>
        <span className="mt-1 block text-[11px] text-muted-foreground">{new Date(f.created_at).toLocaleString("en-GB")}</span></li>)}</ul>
      :<p className="mt-2 text-sm text-muted-foreground">No files uploaded.</p>}</section>
    <div className="mx-auto max-w-4xl"><ClaimPayout claimId={claim.id} status={claim.status}
      amountMinor={claim.approved_amount_minor!==null?Number(claim.approved_amount_minor):null} currency={claim.currency}
      canPay={canPay} refundable={refundable} counter={isCounterMethod(payment?.provider)}
      refunds={(refunds??[]).map(r=>({...r,amount_minor:Number(r.amount_minor)}))}/></div>
  </div>;
}
