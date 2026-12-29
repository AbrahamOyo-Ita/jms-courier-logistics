"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { calculatePrice, type RateCard } from "@/lib/pricing/engine";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

const roles = ["super_admin", "country_admin", "office_manager"] as const;
const fail = (message: string) => ({ ok: false as const, message });

async function scopedShipment(shipmentId: string) {
  const scope = await getAdminScope();
  if (!scope.available || scope.originCities?.length === 0) return null;
  let q = adminDb().from("shipments").select("id,origin_city_id,quote_id,paid_amount_minor,paid_currency").eq("id",shipmentId);
  if (scope.originCities) q = q.in("origin_city_id",scope.originCities);
  const { data } = await q.maybeSingle();
  return data;
}

export async function recordHubMeasurement(input: unknown) {
  const schema = z.object({ shipmentId: z.uuid(), parcelId: z.uuid(), actualKg: z.number().positive().max(1000),
    lengthCm: z.number().positive().max(300), widthCm: z.number().positive().max(300),
    heightCm: z.number().positive().max(300), reason: z.string().trim().min(3).max(1000) });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("Check the measurements and reason.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot record measurements.");
  const p = parsed.data;
  const shipment = await scopedShipment(p.shipmentId);
  if (!shipment?.quote_id) return fail("Shipment is outside your scope or has no locked quote.");
  const db = adminDb();
  const [parcelsResult, quoteResult] = await Promise.all([
    db.from("shipment_parcels").select("id,quantity,actual_grams,length_mm,width_mm,height_mm").eq("shipment_id",p.shipmentId),
    db.from("quotes").select("rate_card_id,route_id").eq("id",shipment.quote_id).single(),
  ]);
  if (parcelsResult.error || quoteResult.error || !parcelsResult.data?.some(x=>x.id===p.parcelId)) return fail("Parcel not found.");
  const { data: rate } = await db.from("rate_cards").select("*").eq("id",quoteResult.data.rate_card_id).single();
  const { data: route } = await db.from("routes").select("requires_customs").eq("id",quoteResult.data.route_id).single();
  if (!rate || !route) return fail("Rate card is unavailable.");
  const card: RateCard = { currency:rate.currency,basis:rate.basis,baseRate:Number(rate.base_rate),
    perUnitRate:Number(rate.per_unit_rate),routeRateMultiplierBps:rate.route_rate_multiplier_bps,
    volumetricDivisor:rate.volumetric_divisor,fuelSurchargeBps:rate.fuel_surcharge_bps,
    customsHandlingFee:Number(rate.customs_handling_fee),marginBps:rate.margin_bps,minCharge:Number(rate.min_charge) };
  const measured = parcelsResult.data.map(parcel=>parcel.id===p.parcelId
    ? { actualKg:p.actualKg,lengthCm:p.lengthCm,widthCm:p.widthCm,heightCm:p.heightCm,quantity:parcel.quantity }
    : { actualKg:parcel.actual_grams/1000,lengthCm:parcel.length_mm/10,widthCm:parcel.width_mm/10,
      heightCm:parcel.height_mm/10,quantity:parcel.quantity });
  const price = calculatePrice({ card, parcels:measured, international:route.requires_customs });
  const oldAmount = Number(shipment.paid_amount_minor ?? 0);
  const status = price.total > oldAmount ? "payment_due" : price.total < oldAmount ? "refund_due" : "accepted";
  const row = { shipment_id:p.shipmentId,parcel_id:p.parcelId,recorded_by:access.actor.id,
    actual_grams:Math.ceil(p.actualKg*1000),length_mm:Math.round(p.lengthCm*10),
    width_mm:Math.round(p.widthCm*10),height_mm:Math.round(p.heightCm*10),
    old_amount_minor:oldAmount,new_amount_minor:price.total,currency:price.currency,reason:p.reason,status };
  const { data: saved, error } = await db.from("shipment_measurements").insert(row).select("id").single();
  if (error || !saved) return fail("Could not record the measurement.");
  // Open the adjustment against what has actually been paid so far (earlier balance
  // charges and refunds included). A later re-weigh replaces any adjustment still open.
  const { data: settled, error: settleError } = await db.rpc("settle_measurement", {
    p_measurement_id: saved.id, p_actor: access.actor.id });
  const settlement = (Array.isArray(settled) ? settled[0] : settled) as
    { kind: "charge" | "refund" | "manual" | "none"; amount_minor: number | string; record_id: string | null } | null;
  await recordAudit({ actorId:access.actor.id,actorRoles:access.actor.roles,action:"hub_measurement_recorded",
    entityType:"shipment_measurement",entityId:saved.id,
    after:{ ...row, settlement: settleError ? { error: settleError.code } : settlement } });
  revalidatePath("/admin/hub"); revalidatePath(`/admin/shipments/${p.shipmentId}`); revalidatePath("/admin/finance/refunds");
  if (settleError || !settlement) {
    console.error(JSON.stringify({ level:"error", msg:"measurement_settlement_failed", code:settleError?.code, measurementId:saved.id }));
    return { ok:true as const,status,deltaMinor:price.total-oldAmount,currency:price.currency,
      settlement:"failed" as const, settlementAmountMinor:0 };
  }
  return { ok:true as const,status,deltaMinor:price.total-oldAmount,currency:price.currency,
    settlement:settlement.kind, settlementAmountMinor:Number(settlement.amount_minor) };
}

export async function recordContentCheck(input: unknown) {
  const parsed = z.object({shipmentId:z.uuid(),outcome:z.enum(["matched","discrepancy","rejected"]),
    note:z.string().trim().min(3).max(1000),photoPath:z.string().max(300).optional()}).safeParse(input);
  if (!parsed.success) return fail("Check the content verification details.");
  const access = await requireStaffActor(roles);
  if (!access.ok || !(await scopedShipment(parsed.data.shipmentId))) return fail("Shipment is outside your scope.");
  if (parsed.data.photoPath) {
    if (!parsed.data.photoPath.startsWith(`${parsed.data.shipmentId}/${access.actor.id}/hub-`)) return fail("Photo is not associated with this check.");
    const {data:photo} = await adminDb().storage.from("shipment-media").list(`${parsed.data.shipmentId}/${access.actor.id}`, {limit:100});
    if (!photo?.some(file=>`${parsed.data.shipmentId}/${access.actor.id}/${file.name}`===parsed.data.photoPath)) return fail("Photo was not uploaded.");
  }
  const row = {shipment_id:parsed.data.shipmentId,verified_by:access.actor.id,
    outcome:parsed.data.outcome,note:parsed.data.note,photo_path:parsed.data.photoPath ?? null};
  const { data, error } = await adminDb().from("hub_content_checks").insert(row).select("id").single();
  if (error || !data) return fail("Could not record content check.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"hub_content_checked",
    entityType:"hub_content_check",entityId:data.id,after:row});
  revalidatePath("/admin/hub");
  return {ok:true as const};
}

export async function uploadHubPhoto(formData: FormData) {
  const shipmentId = String(formData.get("shipmentId") ?? "");
  const file = formData.get("photo");
  if (!z.uuid().safeParse(shipmentId).success || !(file instanceof File) ||
      !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5_000_000 || file.size === 0)
    return fail("Choose a JPEG, PNG or WebP photo under 5 MB.");
  const access = await requireStaffActor(roles);
  if (!access.ok || !(await scopedShipment(shipmentId))) return fail("Shipment is outside your scope.");
  const extension = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
  const path = `${shipmentId}/${access.actor.id}/hub-${crypto.randomUUID()}.${extension}`;
  const {error} = await adminDb().storage.from("shipment-media").upload(path,file,{contentType:file.type,upsert:false});
  if (error) return fail("Photo upload failed.");
  return {ok:true as const,path};
}

export async function createManifest(input: unknown) {
  const parsed = z.object({originOfficeId:z.string().min(1),destinationCityId:z.string().min(1),partnerOrgId:z.uuid().optional()}).safeParse(input);
  if (!parsed.success) return fail("Check the manifest details.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot create manifests.");
  const scope = await getAdminScope();
  const db = adminDb();
  const {data:office} = await db.from("offices").select("id,city_id").eq("id",parsed.data.originOfficeId).eq("is_active",true).maybeSingle();
  if (!office || !scope.available || (scope.originCities && !scope.originCities.includes(office.city_id))) return fail("Office is outside your scope.");
  if (parsed.data.partnerOrgId) {
    const {data:partner} = await db.from("organizations").select("id").eq("id",parsed.data.partnerOrgId).eq("kind","partner").eq("status","approved").maybeSingle();
    if (!partner) return fail("Choose an approved partner.");
  }
  const code = `MAN-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
  const row = {code,origin_office_id:office.id,destination_city_id:parsed.data.destinationCityId,
    partner_org_id:parsed.data.partnerOrgId ?? null,created_by:access.actor.id};
  const {data,error} = await db.from("manifests").insert(row).select("id").single();
  if (error || !data) return fail("Could not create manifest.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"manifest_created",entityType:"manifest",entityId:data.id,after:row});
  revalidatePath("/admin/hub/manifests");
  return {ok:true as const,id:data.id};
}

export async function addManifestShipment(input: unknown) {
  const parsed = z.object({manifestId:z.uuid(),shipmentId:z.uuid(),bagCode:z.string().trim().max(60).optional()}).safeParse(input);
  if (!parsed.success) return fail("Check the scan details.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot add shipments.");
  const db = adminDb();
  const {data:manifest} = await db.from("manifests").select("id,status,origin_office_id,destination_city_id").eq("id",parsed.data.manifestId).maybeSingle();
  const shipment = await scopedShipment(parsed.data.shipmentId);
  if (!manifest || manifest.status!=="open" || !shipment) return fail("Manifest or shipment is unavailable.");
  const {data:office} = await db.from("offices").select("city_id").eq("id",manifest.origin_office_id).single();
  if (!office || office.city_id!==shipment.origin_city_id) return fail("Shipment does not belong to this origin office.");
  const row = {manifest_id:manifest.id,shipment_id:shipment.id,bag_code:parsed.data.bagCode ?? null};
  const {error} = await db.from("manifest_shipments").insert(row);
  if (error) return fail(error.code==="23505" ? "Shipment is already on this manifest." : "Could not add shipment.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"manifest_shipment_added",
    entityType:"manifest",entityId:manifest.id,after:row});
  revalidatePath(`/admin/hub/manifests/${manifest.id}`);
  return {ok:true as const};
}

export async function addManifestShipmentByTracking(input: unknown) {
  const parsed = z.object({manifestId:z.uuid(),trackingId:z.string().regex(/^JMS-[A-Z]{2}-[A-Z]{2}-\d{6}$/),bagCode:z.string().trim().max(60).optional()}).safeParse(input);
  if (!parsed.success) return fail("Enter a complete tracking ID.");
  const scope = await getAdminScope();
  if (!scope.available || scope.originCities?.length===0) return fail("No assigned scope.");
  let query = adminDb().from("shipments").select("id").eq("tracking_id",parsed.data.trackingId);
  if (scope.originCities) query=query.in("origin_city_id",scope.originCities);
  const {data:shipment} = await query.maybeSingle();
  if (!shipment) return fail("Shipment is not in your scope.");
  return addManifestShipment({manifestId:parsed.data.manifestId,shipmentId:shipment.id,bagCode:parsed.data.bagCode});
}

export async function transitionManifest(input: unknown) {
  const parsed = z.object({manifestId:z.uuid(),next:z.enum(["dispatched","received"])}).safeParse(input);
  if (!parsed.success) return fail("Invalid manifest action.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot move manifests.");
  const db = adminDb();
  const {data:manifest} = await db.from("manifests").select("*").eq("id",parsed.data.manifestId).maybeSingle();
  if (!manifest) return fail("Manifest not found.");
  const {data:office} = await db.from("offices").select("city_id").eq("id",manifest.origin_office_id).single();
  const scope = await getAdminScope();
  const actionCity=parsed.data.next==="received"?manifest.destination_city_id:office?.city_id;
  if (!office || !scope.available || (scope.originCities && (!actionCity || !scope.originCities.includes(actionCity)))) return fail("Manifest is outside your scope.");
  if ((parsed.data.next==="dispatched" && manifest.status!=="open") ||
      (parsed.data.next==="received" && manifest.status!=="dispatched")) return fail("Manifest is not in the right state.");
  const {count} = await db.from("manifest_shipments").select("shipment_id",{count:"exact",head:true}).eq("manifest_id",manifest.id);
  if (parsed.data.next==="dispatched" && !count) return fail("Add at least one scanned shipment before dispatch.");
  const after = parsed.data.next==="dispatched" ? {status:"dispatched",dispatched_at:new Date().toISOString()} :
    {status:"received",received_at:new Date().toISOString()};
  const {error} = await db.from("manifests").update(after).eq("id",manifest.id).eq("status",manifest.status);
  if (error) return fail("Could not update manifest.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:`manifest_${parsed.data.next}`,
    entityType:"manifest",entityId:manifest.id,before:manifest,after});
  revalidatePath(`/admin/hub/manifests/${manifest.id}`); revalidatePath("/admin/hub/manifests");
  return {ok:true as const};
}
