"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";
import { noticeUser } from "@/server/notifications/notice";
import { CLAIM_STATUS_LABEL, ticketRef } from "@/lib/support/cases";

const fail=(message:string)=>({ok:false as const,message});

async function scopedShipment(id:string){const scope=await getAdminScope();if(!scope.available||scope.originCities?.length===0)return null;let q=adminDb().from("shipments").select("id,tracking_id,paid_currency,paid_amount_minor,sender_user_id").eq("id",id);if(scope.originCities)q=q.in("origin_city_id",scope.originCities);const {data}=await q.maybeSingle();return data;}

export async function createAdminClaim(input:unknown){
  const parsed=z.object({shipmentId:z.uuid(),kind:z.enum(["damaged","delayed","lost"]),description:z.string().trim().min(10).max(5000),claimedAmountMinor:z.number().int().min(0).optional()}).safeParse(input);
  if(!parsed.success)return fail("Check the claim details.");
  const access=await requireStaffActor(["super_admin","support_agent","finance_officer"]);
  if(!access.ok)return fail("You cannot open claims.");
  const shipment=await scopedShipment(parsed.data.shipmentId);
  if(!shipment)return fail("Shipment is outside your scope.");
  const row={shipment_id:shipment.id,claimant_user_id:shipment.sender_user_id,kind:parsed.data.kind,
    description:parsed.data.description,claimed_amount_minor:parsed.data.claimedAmountMinor??null,
    currency:shipment.paid_currency??null};
  const {data,error}=await adminDb().from("claims").insert(row).select("id").single();
  if(error||!data)return fail("Could not open claim.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"claim_opened",entityType:"claim",entityId:data.id,after:row});
  revalidatePath("/admin/claims");return {ok:true as const,id:data.id};
}

export async function createAdminClaimByTracking(input:unknown){
  const parsed=z.object({trackingId:z.string().regex(/^JMS-[A-Z]{2}-[A-Z]{2}-\d{6}$/),
    kind:z.enum(["damaged","delayed","lost"]),description:z.string().trim().min(10).max(5000),
    claimedAmountMinor:z.number().int().min(0).optional()}).safeParse(input);
  if(!parsed.success)return fail("Check the tracking ID and claim details.");
  const access=await requireStaffActor(["super_admin","support_agent","finance_officer"]);
  if(!access.ok)return fail("You cannot open claims.");
  const {data:shipment}=await adminDb().from("shipments").select("id").eq("tracking_id",parsed.data.trackingId).maybeSingle();
  if(!shipment)return fail("Shipment not found.");
  return createAdminClaim({shipmentId:shipment.id,kind:parsed.data.kind,
    description:parsed.data.description,claimedAmountMinor:parsed.data.claimedAmountMinor});
}

export async function updateAdminClaim(input:unknown){
  const parsed=z.object({id:z.uuid(),status:z.enum(["investigating","approved","denied"]),
    decisionNote:z.string().trim().min(3).max(2000),approvedAmountMinor:z.number().int().min(0).optional()}).safeParse(input);
  if(!parsed.success)return fail("Check the claim decision.");
  const access=await requireStaffActor(["super_admin","support_agent","finance_officer"]);
  if(!access.ok)return fail("You cannot decide claims.");
  const db=adminDb();const {data:before}=await db.from("claims").select("*").eq("id",parsed.data.id).maybeSingle();
  if(!before||!(await scopedShipment(before.shipment_id)))return fail("Claim is outside your scope.");
  if(["paid","denied"].includes(before.status))return fail("This claim is closed.");
  if(parsed.data.status==="approved"&&(!parsed.data.approvedAmountMinor||parsed.data.approvedAmountMinor<=0))return fail("Enter the approved payout amount.");
  const after={status:parsed.data.status,decision_note:parsed.data.decisionNote,
    approved_amount_minor:parsed.data.status==="approved"?parsed.data.approvedAmountMinor:null,
    decided_at:parsed.data.status==="investigating"?null:new Date().toISOString(),
    assigned_to:access.actor.id};
  const {error}=await db.from("claims").update(after).eq("id",before.id).eq("status",before.status);
  if(error)return fail("Could not update claim.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:`claim_${parsed.data.status}`,
    entityType:"claim",entityId:before.id,before,after});
  if(before.claimant_user_id&&parsed.data.status!==before.status)
    await noticeUser({userId:before.claimant_user_id,sourceKey:`claim:${before.id}:${parsed.data.status}`,
      title:`Claim ${CLAIM_STATUS_LABEL[parsed.data.status]?.toLowerCase()}`,body:parsed.data.decisionNote.slice(0,280),href:`/app/claims/${before.id}`});
  revalidatePath("/admin/claims");revalidatePath(`/admin/claims/${before.id}`);
  return {ok:true as const};
}

export async function openTicketFromContact(contactId:string){
  if(!z.uuid().safeParse(contactId).success)return fail("Invalid message.");
  const access=await requireStaffActor(["super_admin","support_agent"]);
  if(!access.ok)return fail("You cannot open tickets.");
  const db=adminDb();const {data:contact}=await db.from("contact_messages").select("*").eq("id",contactId).maybeSingle();
  if(!contact)return fail("Message not found.");
  let shipmentId:string|null=null;
  if(contact.tracking_id){const {data:shipment}=await db.from("shipments").select("id").eq("tracking_id",contact.tracking_id).maybeSingle();shipmentId=shipment?.id??null;}
  if(shipmentId){if(!(await scopedShipment(shipmentId)))return fail("Message is outside your scope.");}
  else if((await getAdminScope()).originCities!==null)return fail("Only a super admin can triage messages without a linked shipment.");
  const row={contact_message_id:contact.id,shipment_id:shipmentId,subject:`${contact.topic}: ${contact.name}`,
    description:contact.message,assigned_to:access.actor.id};
  const {data,error}=await db.from("support_tickets").insert(row).select("id").single();
  if(error||!data)return fail(error?.code==="23505"?"A ticket already exists for this message.":"Could not open ticket.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"ticket_opened",
    entityType:"support_ticket",entityId:data.id,after:row});
  revalidatePath("/admin/support");return {ok:true as const,id:data.id};
}

export async function openTicketFromContactForm(formData:FormData){
  await openTicketFromContact(String(formData.get("contactId")??""));
}

export async function updateSupportTicket(input:unknown){
  const parsed=z.object({id:z.uuid(),status:z.enum(["open","waiting_customer","resolved","closed"]),
    priority:z.enum(["normal","high","urgent"]),assignedTo:z.uuid().nullable().optional(),
    slaDueAt:z.iso.datetime().nullable().optional()}).safeParse(input);
  if(!parsed.success)return fail("Check the ticket fields.");
  const access=await requireStaffActor(["super_admin","support_agent"]);
  if(!access.ok)return fail("You cannot edit tickets.");
  const db=adminDb();const {data:before}=await db.from("support_tickets").select("*").eq("id",parsed.data.id).maybeSingle();
  if(!before)return fail("Ticket not found.");
  if(before.shipment_id){if(!(await scopedShipment(before.shipment_id)))return fail("Ticket is outside your scope.");}
  else if((await getAdminScope()).originCities!==null)return fail("Ticket is outside your scope.");
  const after={status:parsed.data.status,priority:parsed.data.priority,assigned_to:parsed.data.assignedTo??null,
    sla_due_at:parsed.data.slaDueAt??null};
  const {error}=await db.from("support_tickets").update(after).eq("id",before.id);
  if(error)return fail("Could not update ticket.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"ticket_updated",
    entityType:"support_ticket",entityId:before.id,before,after});
  revalidatePath(`/admin/support/${before.id}`);revalidatePath("/admin/support");return {ok:true as const};
}

export async function addSupportReply(input:unknown){
  const parsed=z.object({ticketId:z.uuid(),body:z.string().trim().min(1).max(5000),visibility:z.enum(["internal","customer"])}).safeParse(input);
  if(!parsed.success)return fail("Enter a reply.");
  const access=await requireStaffActor(["super_admin","support_agent"]);
  if(!access.ok)return fail("You cannot reply.");
  const db=adminDb();const {data:ticket}=await db.from("support_tickets").select("id,shipment_id,contact_message_id,customer_user_id,subject").eq("id",parsed.data.ticketId).maybeSingle();
  if(!ticket)return fail("Ticket not found.");
  if(ticket.shipment_id){if(!(await scopedShipment(ticket.shipment_id)))return fail("Ticket is outside your scope.");}
  else if((await getAdminScope()).originCities!==null)return fail("Ticket is outside your scope.");
  if(parsed.data.visibility==="customer"){
    if(!ticket.customer_user_id){
      if(!ticket.contact_message_id)return fail("This ticket has no customer email. Add an internal note instead.");
      if(!process.env.RESEND_API_KEY||!process.env.EMAIL_FROM)return fail("Email delivery is not configured. Save an internal note instead.");
      const {data:contact}=await db.from("contact_messages").select("email").eq("id",ticket.contact_message_id).single();
      if(!contact?.email)return fail("Customer email is unavailable.");
      try{
        const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[contact.email],subject:`JMS support: ${ticket.subject}`,text:parsed.data.body}),signal:AbortSignal.timeout(10000)});
        if(!response.ok)return fail("Email delivery failed. The reply was not recorded; try again.");
      }catch{return fail("Email delivery failed. The reply was not recorded; try again.");}
    }
  }
  const row={ticket_id:ticket.id,author_id:access.actor.id,body:parsed.data.body,visibility:parsed.data.visibility};
  const {data,error}=await db.from("support_replies").insert(row).select("id").single();
  if(error||!data)return fail("Could not save reply.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:"ticket_reply_added",
    entityType:"support_reply",entityId:data.id,after:{ticket_id:ticket.id,visibility:row.visibility}});
  if(row.visibility==="customer"&&ticket.customer_user_id){
    await db.from("support_tickets").update({status:"waiting_customer"}).eq("id",ticket.id).eq("status","open");
    await noticeUser({userId:ticket.customer_user_id,sourceKey:`ticket-reply:${data.id}`,
      title:`Reply on ${ticketRef(ticket.id)}`,body:parsed.data.body.slice(0,280),href:`/app/support/${ticket.id}`});
  }
  revalidatePath(`/admin/support/${ticket.id}`);return {ok:true as const};
}

/** Approve or reject a sender identity check (international shipments above the threshold). */
export async function reviewIdentityCheck(input:unknown){
  const parsed=z.object({userId:z.uuid(),decision:z.enum(["approved","rejected"]),note:z.string().trim().max(1000).optional()}).safeParse(input);
  if(!parsed.success)return fail("Choose a decision.");
  if(parsed.data.decision==="rejected"&&!parsed.data.note)return fail("Tell the customer what to fix.");
  const access=await requireStaffActor(["super_admin","country_admin","support_agent"]);
  if(!access.ok)return fail("You cannot review identity checks.");
  if(access.actor.id===parsed.data.userId)return fail("You cannot review your own identity check.");
  const db=adminDb();const {data:before}=await db.from("sender_kyc").select("*").eq("user_id",parsed.data.userId).maybeSingle();
  if(!before)return fail("Identity check not found.");
  if(before.status!=="pending")return fail("This check has already been decided.");
  const after={status:parsed.data.decision,review_note:parsed.data.note||null,reviewed_by:access.actor.id,reviewed_at:new Date().toISOString()};
  const {data:updated,error}=await db.from("sender_kyc").update(after).eq("user_id",before.user_id).eq("status","pending").select("user_id");
  if(error||!updated?.length)return fail("Could not save the decision.");
  await recordAudit({actorId:access.actor.id,actorRoles:access.actor.roles,action:`sender_kyc_${parsed.data.decision}`,
    entityType:"sender_kyc",entityId:before.user_id,before:{...before,document_path:"[redacted]",selfie_path:"[redacted]"},after});
  await noticeUser({userId:before.user_id,sourceKey:`kyc:${before.user_id}:${after.reviewed_at}`,
    title:parsed.data.decision==="approved"?"Identity verified":"Identity check needs attention",
    body:parsed.data.decision==="approved"?"You can now send international shipments above the declared-value limit.":`We couldn't verify your ID: ${parsed.data.note}`,
    href:"/app/identity"});
  revalidatePath("/admin/customers/identity");return {ok:true as const};
}
