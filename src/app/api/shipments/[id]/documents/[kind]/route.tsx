import { NextResponse } from "next/server";
import { Document, Image, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import bwipjs from "bwip-js/node";
import { getPortalSession } from "@/server/auth/session";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb, userDb } from "@/server/db";
import { loadShipmentLabels, pdfResponse, renderLabels } from "@/server/documents/labels";

export const runtime = "nodejs";

type Kind = "label" | "invoice" | "customs";
const blue = "#071c45";
const gold = "#ca9a47";
const money = (minor: number, currency: string) => `${currency} ${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
type Address = { name?: string; phone?: string; line1?: string; line2?: string; city?: string; countryCode?: string };
function address(value: unknown): Address { return typeof value === "object" && value !== null ? value as Address : {}; }
function AddressBlock({ title, value }: { title: string; value: Address }) {
  return <View style={{ marginBottom: 12 }}><Text style={{ color: gold, fontSize: 9, fontWeight: 700, marginBottom: 3 }}>{title}</Text>
    <Text style={{ fontSize: 12, fontWeight: 700 }}>{value.name || "—"}</Text>
    <Text style={{ fontSize: 10, lineHeight: 1.4 }}>{[value.line1, value.line2, value.city, value.countryCode].filter(Boolean).join(", ")}</Text>
    <Text style={{ fontSize: 10 }}>{value.phone || ""}</Text></View>;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["label", "invoice", "customs"].includes(kind)) return new NextResponse(null, { status: 404 });
  const session = await getPortalSession();
  if (session.kind !== "user") return new NextResponse(null, { status: 401 });
  const user = await userDb();
  const { data: visible } = await user.from("shipments").select("id").eq("id", id).maybeSingle();
  if (!visible) {
    const scope = await getAdminScope();
    if (!scope.available) return new NextResponse(null, { status: 404 });
    const { data: shipment } = await adminDb().from("shipments").select("origin_city_id").eq("id", id).maybeSingle();
    if (!shipment || (scope.originCities && !scope.originCities.includes(shipment.origin_city_id))) return new NextResponse(null, { status: 404 });
  }
  if (kind === "label") {
    const labels = await loadShipmentLabels([id]);
    if (!labels.length) return new NextResponse(null, { status: 404 });
    const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    return pdfResponse(await renderLabels(labels, siteOrigin), `${labels[0]!.trackingId}-label.pdf`);
  }
  const db = adminDb();
  const [{ data: shipment }, { data: invoice }, { data: parcels }] = await Promise.all([
    db.from("shipments").select("id,tracking_id,origin_city_id,destination_city_id,pickup_address,delivery_address,paid_currency,paid_amount_minor,created_at,route_id").eq("id", id).single(),
    db.from("invoices").select("invoice_number,currency,subtotal_minor,tax_minor,total_minor,issued_at").eq("shipment_id", id).maybeSingle(),
    db.from("shipment_parcels").select("id,quantity,actual_grams,length_mm,width_mm,height_mm").eq("shipment_id", id),
  ]);
  if (!shipment) return new NextResponse(null, { status: 404 });
  const origin = address(shipment.pickup_address), destination = address(shipment.delivery_address);
  const parcelIds = (parcels ?? []).map(p => p.id);
  const { data: items } = parcelIds.length ? await db.from("shipment_items").select("description,category,quantity,declared_value_minor,hs_code,origin_country").in("parcel_id", parcelIds) : { data: [] };
  const international = shipment.tracking_id.split("-")[1] !== shipment.tracking_id.split("-")[2];
  if (kind === "customs" && !international) return new NextResponse(null, { status: 404 });
  const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const qr = await bwipjs.toBuffer({ bcid: "qrcode", text: new URL(`/track/${shipment.tracking_id}`, siteOrigin).toString(), scale: 5, includetext: false });
  const qrImage = `data:image/png;base64,${qr.toString("base64")}`;
  const type = kind as Kind;
  const page = type === "label" ? [288, 432] as [number, number] : "A4" as const;
  const pdf = <Document title={`JMS ${type} ${shipment.tracking_id}`}><Page size={page} style={{ padding: type === "label" ? 18 : 38, fontFamily: "Helvetica", color: blue }}>
    <Text style={{ fontSize: type === "label" ? 19 : 22, fontWeight: 700 }}>JMS <Text style={{ color: gold }}>Courier & Logistics</Text></Text>
    <Text style={{ fontSize: 9, marginTop: 5, marginBottom: 16, color: "#64748b" }}>{type === "label" ? "SHIPPING LABEL · 4 × 6 IN" : type === "invoice" ? "COMMERCIAL INVOICE" : "CUSTOMS DECLARATION"}</Text>
    <Text style={{ fontSize: type === "label" ? 16 : 14, fontWeight: 700, marginBottom: 12 }}>{shipment.tracking_id}</Text>
    {type === "label" ? <>
      <View style={{ borderTop: "1 solid #d6dce8", paddingTop: 12 }}><AddressBlock title="FROM" value={origin}/><AddressBlock title="TO" value={destination}/></View>
      <Text style={{ fontSize: 10, marginTop: 5 }}>{shipment.origin_city_id} → {shipment.destination_city_id}</Text>
      <View style={{ alignItems: "center", marginTop: 12 }}>{/* react-pdf <Image> renders into a PDF and takes no alt; the tracking ID is printed as text above. */}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={qrImage} style={{ width: 104, height: 104 }}/></View>
      <Text style={{ fontSize: 8, textAlign: "center", marginTop: 5 }}>Scan for current tracking status</Text>
    </> : <>
      <Text style={{ fontSize: 10, marginBottom: 14 }}>Issued {new Date(invoice?.issued_at ?? shipment.created_at).toLocaleDateString("en-GB")} · {invoice?.invoice_number ?? shipment.tracking_id}</Text>
      <View style={{ flexDirection: "row", gap: 25, borderTop: "1 solid #d6dce8", paddingTop: 14 }}><View style={{ flex: 1 }}><AddressBlock title="SENDER" value={origin}/></View><View style={{ flex: 1 }}><AddressBlock title="RECIPIENT" value={destination}/></View></View>
      <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 15, marginBottom: 8 }}>Declared contents</Text>
      {(items ?? []).map((item, index) => <View key={index} style={{ borderTop: "1 solid #e2e8f0", paddingVertical: 7, flexDirection: "row" }}><Text style={{ flex: 1, fontSize: 10 }}>{item.description}{item.hs_code ? ` · HS ${item.hs_code}` : ""}</Text><Text style={{ width: 45, textAlign: "right", fontSize: 10 }}>× {item.quantity}</Text><Text style={{ width: 100, textAlign: "right", fontSize: 10 }}>{money(Number(item.declared_value_minor), shipment.paid_currency ?? invoice?.currency ?? "NGN")}</Text></View>)}
      {type === "invoice" ? <View style={{ marginTop: 20, alignItems: "flex-end" }}><Text style={{ fontSize: 11 }}>Shipping and handling: {money(Number(invoice?.subtotal_minor ?? shipment.paid_amount_minor ?? 0), invoice?.currency ?? shipment.paid_currency ?? "NGN")}</Text><Text style={{ fontSize: 11 }}>Tax: {money(Number(invoice?.tax_minor ?? 0), invoice?.currency ?? shipment.paid_currency ?? "NGN")}</Text><Text style={{ fontSize: 14, fontWeight: 700, marginTop: 8 }}>Total: {money(Number(invoice?.total_minor ?? shipment.paid_amount_minor ?? 0), invoice?.currency ?? shipment.paid_currency ?? "NGN")}</Text></View>
        : <><Text style={{ marginTop: 20, fontSize: 11 }}>Total declared value: {money((items ?? []).reduce((sum, item) => sum + Number(item.declared_value_minor) * item.quantity, 0), shipment.paid_currency ?? "NGN")}</Text><Text style={{ fontSize: 9, marginTop: 10 }}>The sender must confirm the accuracy of the declaration and any required customs classification before handover.</Text></>}
    </>}
  </Page></Document>;
  const buffer = await renderToBuffer(pdf);
  return new NextResponse(new Uint8Array(buffer), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${shipment.tracking_id}-${type}.pdf"`, "Cache-Control": "private, no-store" } });
}
