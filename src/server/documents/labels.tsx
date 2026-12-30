import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Document, Image, Page, Path, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import bwipjs from "bwip-js/node";

import {
  HANDLING_MARKS,
  HANDOVERS,
  piecesText,
  serviceName,
  sizeText,
  ticketCells,
  travelsBy,
  type Ticket,
  type TicketParty,
} from "@/lib/labels/ticket";
import { CITIES } from "@/lib/network/seed";
import { SERVICE_TIERS, type ServiceTier } from "@/lib/network/types";
import { adminDb } from "@/server/db";

/**
 * 4 × 6 inch shipping labels (CLAUDE.md A4), in the same design as the ticket on screen
 * (components/shipping/shipping-ticket.tsx). The stub carries the tracking ID as a Code 128
 * barcode for hub scanners, and the QR code opens the public tracking page. One page per
 * label, so the same renderer serves a single label, a bulk batch and the API.
 */
const navy = "#06122e";
const blue = "#1b3fa0";
const gold = "#ffc21a";
const grey = "#4a5670";
const line = "#d6dce8";

export type LabelData = Ticket & {
  /** "Piece 2 of 5", when each piece gets its own label. */
  piece?: { index: number; total: number };
  /** Sandbox labels carry a large SPECIMEN mark and must never be used to ship. */
  sandbox?: boolean;
};

type Address = { name?: string; phone?: string; line1?: string; line2?: string; city?: string; countryCode?: string };
const asAddress = (value: unknown): Address => (typeof value === "object" && value !== null ? (value as Address) : {});

/** "port-harcourt" becomes "Port Harcourt" when the city is not in the list. */
export const cityName = (id: string) =>
  CITIES.find((c) => c.id === id)?.name ??
  id.replace(/(^|-)([a-z])/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());

/** One side of a label, from an address as the booking stores it. */
export function labelParty(cityId: string, value: unknown): TicketParty {
  const a = asAddress(value);
  const town = a.city && a.city.toLowerCase() !== cityName(cityId).toLowerCase() ? a.city : undefined;
  return {
    city: cityName(cityId),
    name: a.name ?? "",
    phone: a.phone,
    address: [a.line1, a.line2, town].filter(Boolean).join(", "),
  };
}

/**
 * The PDF's built-in font has Western European letters only. Others lose their marks rather
 * than print as nonsense: "Ọlá" becomes "Olá".
 */
export const printable = (text: string) =>
  [
    ...text
      .normalize("NFD")
      .replace(/[\u0323\u0329\u0331]/g, "")
      .normalize("NFC"),
  ]
    .map((c) =>
      c.codePointAt(0)! < 256 || "–—‘’“”•€™…".includes(c) ? c : c.normalize("NFKD").replace(/[^\x20-\xff]/g, ""),
    )
    .join("");

async function png(options: Parameters<typeof bwipjs.toBuffer>[0]) {
  const buffer = await bwipjs.toBuffer(options);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

let logo: Promise<string | null> | undefined;
/** Shipped with the server through `outputFileTracingIncludes` (next.config.ts). */
const loadLogo = () =>
  (logo ??= readFile(join(process.cwd(), "public", "brand", "jms-logo.png")).then(
    (file) => `data:image/png;base64,${file.toString("base64")}`,
    () => null,
  ));

const oneLine = { maxLines: 1, textOverflow: "ellipsis" } as const;

function PartyBlock({ title, party, end = false }: { title: string; party: TicketParty; end?: boolean }) {
  const city = printable(party.city);
  return (
    <View style={{ width: 122, alignItems: end ? "flex-end" : "flex-start" }}>
      <Text style={{ fontSize: 7 }}>{title}</Text>
      <Text
        style={{
          ...oneLine,
          fontSize: city.length > 13 ? 12 : city.length > 9 ? 15 : 21,
          fontWeight: 700,
          marginTop: 1,
        }}
      >
        {city}
      </Text>
      <Text style={{ ...oneLine, fontSize: 9, fontWeight: 700, marginTop: 3 }}>{printable(party.name) || "–"}</Text>
      {party.address ? (
        <Text
          style={{
            fontSize: 7.5,
            lineHeight: 1.25,
            marginTop: 1,
            maxLines: 3,
            textOverflow: "ellipsis",
            textAlign: end ? "right" : "left",
          }}
        >
          {printable(party.address)}
        </Text>
      ) : null}
      {party.phone ? <Text style={{ fontSize: 8.5, marginTop: 2 }}>{party.phone}</Text> : null}
    </View>
  );
}

export async function renderLabels(labels: LabelData[], siteOrigin: string): Promise<Buffer> {
  const mark = await loadLogo();
  const pages = await Promise.all(
    labels.map(async (label) => ({
      label,
      barcode: label.trackingId
        ? await png({ bcid: "code128", text: label.trackingId, scale: 3, height: 12, includetext: false })
        : null,
      qr: label.trackingId
        ? await png({
            bcid: "qrcode",
            text: new URL(`/track/${label.trackingId}`, siteOrigin).toString(),
            scale: 4,
            includetext: false,
          })
        : null,
    })),
  );
  const title =
    labels.length === 1 ? `JMS label ${labels[0]!.trackingId ?? labels[0]!.to.city}` : `JMS labels (${labels.length})`;
  const doc = (
    <Document title={title}>
      {pages.map(({ label, barcode, qr }, i) => (
        <Page key={i} size={[288, 432]} style={{ fontFamily: "Helvetica", color: navy }}>
          {/* A page that may not wrap shrinks to its content, so the full 4 × 6 in is held here. */}
          <View wrap={false} style={{ height: 432 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                height: 58,
                paddingHorizontal: 16,
              }}
            >
              {/* react-pdf <Image> has no alt; what each one says is also printed as text. */}
              {mark ? (
                // eslint-disable-next-line jsx-a11y/alt-text
                <Image src={mark} style={{ height: 38 }} />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: 700 }}>JMS Courier & Logistics</Text>
              )}
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontSize: 17, fontWeight: 700, color: blue }}>{serviceName(label.tier)}</Text>
                <Text style={{ fontSize: 7.5, color: grey, marginTop: 1 }}>
                  {travelsBy(label.tier)},{" "}
                  {label.piece ? `piece ${label.piece.index} of ${label.piece.total}` : piecesText(label.pieces)}
                </Text>
              </View>
            </View>

            <View
              style={{ backgroundColor: blue, color: "#ffffff", height: 122, paddingHorizontal: 16, paddingTop: 34 }}
            >
              <Svg viewBox="0 0 256 26" style={{ position: "absolute", top: 8, left: 16, width: 256, height: 26 }}>
                <Path d="M34 24Q128 -14 222 24" stroke={gold} strokeWidth={1.8} fill="none" />
                <Path d="M214 15.5L223 24.4L210.6 23.6" stroke={gold} strokeWidth={1.8} fill="none" />
              </Svg>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <PartyBlock title="From" party={label.from} />
                <PartyBlock title="To" party={label.to} end />
              </View>
            </View>

            <View style={{ flexDirection: "row", height: 106, paddingHorizontal: 16, paddingTop: 11, gap: 10 }}>
              <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap" }}>
                {ticketCells(label).map(({ term, value }) => (
                  <View key={term} style={{ width: "50%", height: 29, paddingRight: 6 }}>
                    <Text style={{ fontSize: 7, color: grey }}>{term}</Text>
                    <Text style={{ ...oneLine, fontSize: 9, fontWeight: 700, marginTop: 1.5 }}>
                      {printable(value) || "–"}
                    </Text>
                  </View>
                ))}
              </View>
              {qr ? (
                <View style={{ alignItems: "center", width: 80 }}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text */}
                  <Image src={qr} style={{ width: 78, height: 78 }} />
                  <Text style={{ fontSize: 7, color: grey, marginTop: 3 }}>Scan to track</Text>
                </View>
              ) : null}
            </View>

            <View
              style={{
                height: 32,
                marginHorizontal: 16,
                borderTop: `1 solid ${line}`,
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 10,
                rowGap: 3,
                alignContent: "center",
              }}
            >
              {label.marks.map((m) => (
                <Text key={m} style={{ fontSize: 8, fontWeight: 700 }}>
                  {HANDLING_MARKS[m].toUpperCase()}
                </Text>
              ))}
            </View>

            <View
              style={{
                borderTop: `1.5 dashed ${grey}`,
                backgroundColor: "#fff4d1",
                flexGrow: 1,
                paddingHorizontal: 16,
                paddingTop: 9,
              }}
            >
              {barcode ? (
                <>
                  {/* White behind the bars: scanners need the contrast. */}
                  <View style={{ backgroundColor: "#ffffff", padding: 5, alignItems: "center" }}>
                    {/* eslint-disable-next-line jsx-a11y/alt-text */}
                    <Image src={barcode} style={{ width: 236, height: 34 }} />
                  </View>
                  <Text
                    style={{ fontSize: 14, fontWeight: 700, marginTop: 6, letterSpacing: 0.8, textAlign: "center" }}
                  >
                    {label.trackingId}
                  </Text>
                </>
              ) : (
                <View style={{ height: 58, justifyContent: "flex-end" }}>
                  <View style={{ borderBottom: `1 solid ${navy}` }} />
                  <Text style={{ fontSize: 7.5, color: grey, marginTop: 3 }}>Tracking ID: write in once booked</Text>
                </View>
              )}
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 9 }}>
                {HANDOVERS.map((step) => (
                  <View key={step} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <View style={{ width: 9, height: 9, borderRadius: 2, border: `1 solid ${navy}` }} />
                    <Text style={{ fontSize: 8 }}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>
            {label.sandbox ? (
              <Text
                style={{
                  position: "absolute",
                  top: 190,
                  left: 20,
                  fontSize: 46,
                  color: "#dc2626",
                  opacity: 0.3,
                  transform: "rotate(-30deg)",
                }}
              >
                SPECIMEN
              </Text>
            ) : null}
          </View>
        </Page>
      ))}
    </Document>
  );
  return renderToBuffer(doc);
}

/** The same label once for each piece, numbered. */
export const perPiece = (label: LabelData): LabelData[] =>
  label.pieces < 2
    ? [label]
    : Array.from({ length: label.pieces }, (_, i) => ({ ...label, piece: { index: i + 1, total: label.pieces } }));

const asTier = (value: unknown): ServiceTier | null => SERVICE_TIERS.find((t) => t === value) ?? null;

/** Loads label data for real shipments (callers check access first). Keeps input order. */
export async function loadShipmentLabels(shipmentIds: string[]): Promise<LabelData[]> {
  if (!shipmentIds.length) return [];
  const db = adminDb();
  const [{ data: shipments }, { data: parcels }] = await Promise.all([
    db
      .from("shipments")
      .select(
        "id,tracking_id,origin_city_id,destination_city_id,pickup_address,delivery_address,client_reference,route_id,quote_id",
      )
      .in("id", shipmentIds),
    db
      .from("shipment_parcels")
      .select("shipment_id,quantity,actual_grams,length_mm,width_mm,height_mm")
      .in("shipment_id", shipmentIds),
  ]);
  const routeIds = [...new Set((shipments ?? []).map((s) => s.route_id as string | null).filter((v) => v !== null))];
  const quoteIds = [...new Set((shipments ?? []).map((s) => s.quote_id as string | null).filter((v) => v !== null))];
  const [{ data: routes }, { data: quotes }] = await Promise.all([
    routeIds.length ? db.from("routes").select("id,service_tier").in("id", routeIds) : { data: [] },
    quoteIds.length ? db.from("quotes").select("id,handover:booking_data->>handover").in("id", quoteIds) : { data: [] },
  ]);
  const tiers = new Map((routes ?? []).map((r) => [r.id as string, asTier(r.service_tier)]));
  const handovers = new Map((quotes ?? []).map((q) => [q.id as string, q.handover as unknown]));
  const byId = new Map((shipments ?? []).map((s) => [s.id as string, s]));
  return shipmentIds.flatMap((id): LabelData[] => {
    const s = byId.get(id);
    if (!s) return [];
    const mine = (parcels ?? []).filter((p) => p.shipment_id === id);
    const sizes = new Set(mine.map((p) => sizeText(Number(p.length_mm), Number(p.width_mm), Number(p.height_mm))));
    const handover = handovers.get(s.quote_id as string);
    return [
      {
        trackingId: s.tracking_id as string,
        tier: tiers.get(s.route_id as string) ?? null,
        pieces: mine.reduce((n, p) => n + Number(p.quantity), 0) || 1,
        from: labelParty(s.origin_city_id as string, s.pickup_address),
        to: labelParty(s.destination_city_id as string, s.delivery_address),
        weightKg: mine.reduce((n, p) => n + Number(p.actual_grams) * Number(p.quantity), 0) / 1000 || null,
        size: sizes.size > 1 ? "Mixed sizes" : ([...sizes][0] ?? null),
        reference: (s.client_reference as string | null) ?? null,
        handover: handover === "pickup" || handover === "drop_off" ? handover : null,
        marks: [],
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
