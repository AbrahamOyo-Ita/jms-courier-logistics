import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { FinanceOverview, type PaymentRow, type InvoiceRow } from "@/components/admin/finance-overview";

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const scope = await getAdminScope();
  const live = session.kind === "user" && adminConfigured();
  let payments: PaymentRow[] = [];
  let invoices: InvoiceRow[] = [];
  if (live && scope.available && scope.originCities?.length !== 0) {
    const db = adminDb();
    const [pResult, iResult] = await Promise.all([
      db.from("payments").select("id,quote_id,reference,provider,amount_minor,currency,status,initialized_at,verified_at,shipment_id").order("initialized_at",{ascending:false}).limit(500),
      db.from("invoices").select("id,shipment_id,invoice_number,currency,total_minor,issued_at").order("issued_at",{ascending:false}).limit(500),
    ]);
    if (pResult.error || iResult.error) throw new Error("Unable to load finance records.");
    let paymentRows = pResult.data ?? [];
    let invoiceRows = iResult.data ?? [];
    if (scope.originCities) {
      const quoteIds = paymentRows.map(p=>p.quote_id);
      const shipmentIds = invoiceRows.map(i=>i.shipment_id);
      const [quotes, shipments] = await Promise.all([
        quoteIds.length ? db.from("quotes").select("id,route_id").in("id",quoteIds) : Promise.resolve({data:[]}),
        shipmentIds.length ? db.from("shipments").select("id,origin_city_id").in("id",shipmentIds) : Promise.resolve({data:[]}),
      ]);
      const routeIds = (quotes.data ?? []).map(q=>q.route_id);
      const { data: routes } = routeIds.length ? await db.from("routes").select("id,origin_city_id").in("id",routeIds) : {data:[]};
      const allowedRoutes = new Set((routes ?? []).filter(r=>scope.originCities!.includes(r.origin_city_id)).map(r=>r.id));
      const allowedQuotes = new Set((quotes.data ?? []).filter(q=>allowedRoutes.has(q.route_id)).map(q=>q.id));
      const allowedShipments = new Set((shipments.data ?? []).filter(s=>scope.originCities!.includes(s.origin_city_id)).map(s=>s.id));
      paymentRows = paymentRows.filter(p=>allowedQuotes.has(p.quote_id));
      invoiceRows = invoiceRows.filter(i=>allowedShipments.has(i.shipment_id));
    }
    payments = paymentRows;
    invoices = invoiceRows;
  }
  return <FinanceOverview payments={payments} invoices={invoices} preview={!live} />;
}
