import "server-only";

import { Document, Image, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import bwipjs from "bwip-js/node";
import { adminDb } from "@/server/db";

/**
 * 4 × 6 inch shipping labels (CLAUDE.md A4): tracking ID as a Code 128 barcode for hub
 * scanners plus a QR code to the public tracking page. One page per shipment, so the
 * same renderer serves a single label, a bulk batch and the API.
 */
const blue = "#071c45";
const gold = "#ca9a47";

type Address = { name?: string; phone?: string; line1?: string; line2?: string; city?: string; countryCode?: string };
export type LabelData = {
  trackingId: string;
  originCityId: string;
  destinationCityId: string;
  from: Address;
  to: Address;
  reference?: string | null;
  parcels: number;
  weightGrams: number;
  /** Sandbox labels carry a large SPECIMEN mark and must never be used to ship. */
  sandbox?: boolean;
};

const asAddress = (value: unknown): Address => (typeof value === "object" && value !== null ? (value as Address) : {});

async function png(options: Parameters<typeof bwipjs.toBuffer>[0]) {
  const buffer = await bwipjs.toBuffer(options);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function AddressBlock({ title, value }: { title: string; value: Address }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={{ color: gold, fontSize: 8, fontWeight: 700, marginBottom: 2 }}>{title}</Text>
      <Text style={{ fontSize: 11, fontWeight: 700 }}>{value.name || "—"}</Text>
      <Text style={{ fontSize: 9, lineHeight: 1.35 }}>
        {[value.line1, value.line2, value.city, value.countryCode].filter(Boolean).join(", ")}
      </Text>
      <Text style={{ fontSize: 9 }}>{value.phone || ""}</Text>
    </View>
  );
}

export async function renderLabels(labels: LabelData[], siteOrigin: string): Promise<Buffer> {
  const pages = await Promise.all(
    labels.map(async (label) => ({
      label,
      barcode: await png({ bcid: "code128", text: label.trackingId, scale: 3, height: 14, includetext: false }),
      qr: await png({
        bcid: "qrcode",
        text: new URL(`/track/${label.trackingId}`, siteOrigin).toString(),
        scale: 4,
        includetext: false,
      }),
    })),
  );
  const doc = (
    <Document title={labels.length === 1 ? `JMS label ${labels[0]!.trackingId}` : `JMS labels (${labels.length})`}>
      {pages.map(({ label, barcode, qr }) => (
        <Page key={label.trackingId} size={[288, 432]} style={{ padding: 16, fontFamily: "Helvetica", color: blue }}>
          {label.sandbox ? (
            <Text
              fixed
              style={{
                position: "absolute",
                top: 190,
                left: 20,
                fontSize: 46,
                color: "#dc2626",
                opacity: 0.25,
                transform: "rotate(-30deg)",
              }}
            >
              SPECIMEN
            </Text>
          ) : null}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
            <Text style={{ fontSize: 17, fontWeight: 700 }}>
              JMS <Text style={{ color: gold }}>Courier & Logistics</Text>
            </Text>
            <Text style={{ fontSize: 8, color: "#64748b" }}>{label.sandbox ? "SANDBOX · NOT VALID" : "4 × 6 IN"}</Text>
          </View>
          <View style={{ marginTop: 8, alignItems: "center" }}>
            {/* react-pdf <Image> has no alt; the tracking ID is printed as text below. */}
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={barcode} style={{ width: 250, height: 52 }} />
            <Text style={{ fontSize: 14, fontWeight: 700, marginTop: 4, letterSpacing: 1 }}>{label.trackingId}</Text>
          </View>
          <View style={{ borderTop: "1 solid #d6dce8", marginTop: 8, paddingTop: 8 }}>
            <AddressBlock title="FROM" value={label.from} />
            <AddressBlock title="TO" value={label.to} />
          </View>
          <View style={{ flexDirection: "row", borderTop: "1 solid #d6dce8", paddingTop: 8, gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 9 }}>
                {label.originCityId} → {label.destinationCityId}
              </Text>
              <Text style={{ fontSize: 9, marginTop: 3 }}>
                {label.parcels} {label.parcels === 1 ? "piece" : "pieces"} · {(label.weightGrams / 1000).toFixed(2)} kg
              </Text>
              {label.reference ? <Text style={{ fontSize: 9, marginTop: 3 }}>Ref: {label.reference}</Text> : null}
              <Text style={{ fontSize: 7, marginTop: 8, color: "#64748b" }}>Scan the QR code for live tracking.</Text>
            </View>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={qr} style={{ width: 88, height: 88 }} />
          </View>
        </Page>
      ))}
    </Document>
  );
  return renderToBuffer(doc);
}

/** Loads label data for real shipments (callers check access first). Keeps input order. */
export async function loadShipmentLabels(shipmentIds: string[]): Promise<LabelData[]> {
  if (!shipmentIds.length) return [];
  const db = adminDb();
  const [{ data: shipments }, { data: parcels }] = await Promise.all([
    db
      .from("shipments")
      .select("id,tracking_id,origin_city_id,destination_city_id,pickup_address,delivery_address,client_reference")
      .in("id", shipmentIds),
    db.from("shipment_parcels").select("shipment_id,quantity,actual_grams").in("shipment_id", shipmentIds),
  ]);
  const byId = new Map((shipments ?? []).map((s) => [s.id as string, s]));
  return shipmentIds.flatMap((id) => {
    const s = byId.get(id);
    if (!s) return [];
    const mine = (parcels ?? []).filter((p) => p.shipment_id === id);
    return [
      {
        trackingId: s.tracking_id as string,
        originCityId: s.origin_city_id as string,
        destinationCityId: s.destination_city_id as string,
        from: asAddress(s.pickup_address),
        to: asAddress(s.delivery_address),
        reference: (s.client_reference as string | null) ?? null,
        parcels: mine.reduce((n, p) => n + Number(p.quantity), 0),
        weightGrams: mine.reduce((n, p) => n + Number(p.actual_grams) * Number(p.quantity), 0),
      },
    ];
  });
}

export function pdfResponse(buffer: Buffer, filename: string) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
