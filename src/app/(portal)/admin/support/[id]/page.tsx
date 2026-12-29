import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { SupportTicketEditor } from "@/components/admin/support-ticket-editor";

export default async function Page({params}:{params:Promise<{id:string}>}){
  const session=await requireStaffPage(["super_admin","support_agent"]);
  if(session.kind!=="user"||!adminConfigured())notFound();
  const scope=await getAdminScope();const db=adminDb();const id=(await params).id;
  const {data:ticket}=await db.from("support_tickets").select("id,subject,description,status,priority,assigned_to,sla_due_at,shipment_id,customer_user_id,created_at").eq("id",id).maybeSingle();
  if(!ticket)notFound();
  if(ticket.shipment_id){const {data:shipment}=await db.from("shipments").select("origin_city_id").eq("id",ticket.shipment_id).single();if(!shipment||!scope.available||(scope.originCities&&!scope.originCities.includes(shipment.origin_city_id)))notFound();}
  else if(scope.originCities!==null)notFound();
  const {data:rawReplies}=await db.from("support_replies").select("id,body,visibility,author_id,created_at").eq("ticket_id",id).order("created_at");
  const replies=(rawReplies??[]).map(r=>({id:r.id,body:r.body,created_at:r.created_at,visibility:r.visibility,
    from:r.visibility==="internal"?"Internal note":ticket.customer_user_id&&r.author_id===ticket.customer_user_id?"Customer":"JMS reply to customer"}));
  const {data:roles}=await db.from("user_roles").select("user_id").eq("role","support_agent");
  const ids=[...new Set((roles??[]).map(r=>r.user_id))];
  const {data:profiles}=ids.length?await db.from("profiles").select("id,full_name").in("id",ids):{data:[]};
  return <div className="mx-auto max-w-4xl space-y-6"><Link href="/admin/support" className="text-sm font-semibold text-blue-700 dark:text-highlight">← Support inbox</Link><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><h2 className="font-display text-3xl font-bold">{ticket.subject}</h2><p className="mt-2 text-sm capitalize text-[#c2d0ed]">{ticket.status.replaceAll("_"," ")} · {ticket.priority} priority</p></header><SupportTicketEditor ticket={ticket} replies={replies??[]} staff={(profiles??[]).map(p=>({id:p.id,name:p.full_name||p.id}))}/></div>;
}
