import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { ClaimsBoard, type ClaimRow } from "@/components/admin/claims-board";

export default async function Page() {
  const session=await requireStaffPage(["super_admin","support_agent","finance_officer"]);
  const scope=await getAdminScope();let claims:ClaimRow[]=[];
  if(session.kind==="user"&&adminConfigured()&&scope.available&&scope.originCities?.length!==0){
    const db=adminDb();const {data,error}=await db.from("claims").select("id,shipment_id,kind,status,description,claimed_amount_minor,approved_amount_minor,currency,decision_note,created_at").order("created_at",{ascending:false}).limit(500);
    if(error)throw new Error("Unable to load claims.");
    const ids=(data??[]).map(c=>c.shipment_id);
    const {data:shipments}=ids.length?await db.from("shipments").select("id,tracking_id,origin_city_id").in("id",ids):{data:[]};
    const byId=new Map((shipments??[]).filter(s=>scope.originCities===null||scope.originCities.includes(s.origin_city_id)).map(s=>[s.id,s]));
    claims=(data??[]).filter(c=>byId.has(c.shipment_id)).map(c=>({...c,tracking_id:byId.get(c.shipment_id)?.tracking_id})) as ClaimRow[];
  }
  return <ClaimsBoard claims={claims}/>;
}
