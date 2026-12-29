import type { CountryCode } from "libphonenumber-js/min";
import { accountBookingSchema, type AccountBookingInput } from "@/lib/merchant/booking-schema";
import { SERVICE_TIERS } from "@/lib/network/types";
import { parsePhone } from "@/lib/phone";

/**
 * Bulk booking file format (Phase 7). One row = one shipment with one parcel line and
 * one declared item, which covers most e-commerce orders. Mixed or multi-item orders
 * use the single shipment form. The same columns serve CSV and Excel uploads.
 */
export const BULK_COLUMNS = [
  { key: "reference", header: "Order reference", required: false, example: "ORDER-1042", help: "Your own order number (max 64 characters)." },
  { key: "origin_city", header: "Origin city ID", required: true, example: "lagos", help: "City ID from the network list, e.g. lagos." },
  { key: "destination_city", header: "Destination city ID", required: true, example: "abuja", help: "City ID from the network list." },
  { key: "service_tier", header: "Service tier", required: true, example: "standard", help: SERVICE_TIERS.join(", ") },
  { key: "handover", header: "Handover", required: false, example: "pickup", help: "pickup (default) or drop_off at a JMS office." },
  { key: "sender_name", header: "Sender name", required: true, example: "Sample Store", help: "Leave blank to use the default pickup address." },
  { key: "sender_phone", header: "Sender phone", required: true, example: "+2348012345678", help: "E.164 or local format." },
  { key: "sender_line1", header: "Sender address", required: true, example: "1 Sample Street", help: "Street and number." },
  { key: "sender_line2", header: "Sender address line 2", required: false, example: "", help: "" },
  { key: "sender_city", header: "Sender city", required: true, example: "Lagos", help: "" },
  { key: "sender_country", header: "Sender country", required: true, example: "NG", help: "ISO code: NG, GH…" },
  { key: "recipient_name", header: "Recipient name", required: true, example: "Sample Recipient", help: "" },
  { key: "recipient_phone", header: "Recipient phone", required: true, example: "+2348098765432", help: "E.164 or local format." },
  { key: "recipient_email", header: "Recipient email", required: false, example: "", help: "For delivery updates." },
  { key: "recipient_line1", header: "Recipient address", required: true, example: "2 Example Close", help: "" },
  { key: "recipient_line2", header: "Recipient address line 2", required: false, example: "", help: "" },
  { key: "recipient_city", header: "Recipient city", required: true, example: "Abuja", help: "" },
  { key: "recipient_country", header: "Recipient country", required: true, example: "NG", help: "ISO code." },
  { key: "weight_kg", header: "Weight (kg)", required: true, example: "1.5", help: "Per piece." },
  { key: "length_cm", header: "Length (cm)", required: true, example: "30", help: "" },
  { key: "width_cm", header: "Width (cm)", required: true, example: "20", help: "" },
  { key: "height_cm", header: "Height (cm)", required: true, example: "10", help: "" },
  { key: "pieces", header: "Pieces", required: false, example: "1", help: "Identical boxes (default 1)." },
  { key: "item_description", header: "Item description", required: true, example: "Cotton dresses", help: "Screened against the prohibited items list." },
  { key: "item_category", header: "Item category", required: false, example: "clothing", help: "Default: general." },
  { key: "item_quantity", header: "Item quantity", required: false, example: "3", help: "Default 1." },
  { key: "declared_value", header: "Declared value", required: true, example: "45000", help: "Total value in the shipping currency, e.g. 45000.00." },
  { key: "hs_code", header: "HS code", required: false, example: "", help: "International shipments." },
] as const;

export type BulkColumnKey = (typeof BULK_COLUMNS)[number]["key"];
export type BulkRow = Partial<Record<BulkColumnKey, string>>;
export const MAX_BULK_ROWS = 500;

const normal = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const ALIASES: Partial<Record<BulkColumnKey, string[]>> = {
  reference: ["ref", "orderid", "ordernumber", "orderno", "order"],
  origin_city: ["origin", "from", "fromcity", "origincity"],
  destination_city: ["destination", "to", "tocity", "destinationcity"],
  service_tier: ["service", "tier", "servicelevel"],
  recipient_name: ["receivername", "customername", "consignee", "name"],
  recipient_phone: ["receiverphone", "customerphone", "phone", "phonenumber"],
  recipient_line1: ["receiveraddress", "deliveryaddress", "address", "shippingaddress"],
  recipient_city: ["receivercity", "deliverycity", "city"],
  recipient_country: ["receivercountry", "country"],
  recipient_email: ["receiveremail", "customeremail", "email"],
  weight_kg: ["weight", "kg"],
  length_cm: ["length"],
  width_cm: ["width"],
  height_cm: ["height"],
  item_description: ["description", "contents", "item", "product"],
  declared_value: ["value", "itemvalue", "amount"],
  pieces: ["boxes", "packages", "qty"],
};

/** Header → column key. Exact template headers first, then known aliases. */
export function autoMap(headers: string[]): (BulkColumnKey | null)[] {
  const used = new Set<BulkColumnKey>();
  const pick = (h: string): BulkColumnKey | null => {
    const n = normal(h);
    if (!n) return null;
    const exact = BULK_COLUMNS.find((c) => normal(c.header) === n || normal(c.key) === n);
    if (exact && !used.has(exact.key)) return exact.key;
    for (const [key, list] of Object.entries(ALIASES) as [BulkColumnKey, string[]][])
      if (list.includes(n) && !used.has(key)) return key;
    return null;
  };
  return headers.map((h) => {
    const key = pick(h);
    if (key) used.add(key);
    return key;
  });
}

export function applyMapping(headers: string[], mapping: (BulkColumnKey | null)[], cells: string[][]): BulkRow[] {
  return cells
    .filter((row) => row.some((c) => String(c ?? "").trim() !== ""))
    .map((row) => {
      const out: BulkRow = {};
      mapping.forEach((key, i) => {
        if (key) out[key] = String(row[i] ?? "").trim();
      });
      return out;
    });
}

export type DefaultSender = { name: string; phone: string; line1: string; line2?: string; city: string; countryCode: string };

function phone(value: string | undefined, country: string): string {
  const v = (value ?? "").trim();
  if (!v) return "";
  const parsed = parsePhone(v, (/^[A-Z]{2}$/.test(country) ? country : "NG") as CountryCode);
  return parsed.valid ? parsed.e164 : v;
}
const num = (v: string | undefined) => {
  const s = (v ?? "").replace(/,/g, "").trim();
  return s === "" ? undefined : Number(s);
};
const city = (v: string | undefined) =>
  (v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Declared value in major units ("45,000.50") → minor units, or NaN when malformed. */
export function majorToMinorStrict(v: string | undefined): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec((v ?? "").replace(/[,\s]/g, ""));
  if (!m) return Number.NaN;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** One spreadsheet row → the booking payload the server prices. */
export function rowToBooking(row: BulkRow, sender?: DefaultSender | null): AccountBookingInput {
  const useDefault = sender && !row.sender_name && !row.sender_line1;
  const senderCountry = (useDefault ? sender.countryCode : (row.sender_country ?? "")).toUpperCase();
  const recipientCountry = (row.recipient_country ?? "").toUpperCase();
  const tier = (row.service_tier ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return {
    reference: row.reference || undefined,
    originCityId: city(row.origin_city),
    destinationCityId: city(row.destination_city),
    serviceTier: tier as AccountBookingInput["serviceTier"],
    handover: (row.handover || "pickup").toLowerCase().replace(/[\s-]+/g, "_") as "pickup" | "drop_off",
    pickupAddress: useDefault
      ? { ...sender, line2: sender.line2 || undefined, countryCode: senderCountry }
      : {
          name: row.sender_name ?? "",
          phone: phone(row.sender_phone, senderCountry),
          line1: row.sender_line1 ?? "",
          line2: row.sender_line2 || undefined,
          city: row.sender_city ?? "",
          countryCode: senderCountry,
        },
    deliveryAddress: {
      name: row.recipient_name ?? "",
      phone: phone(row.recipient_phone, recipientCountry),
      line1: row.recipient_line1 ?? "",
      line2: row.recipient_line2 || undefined,
      city: row.recipient_city ?? "",
      countryCode: recipientCountry,
    },
    receiverEmail: row.recipient_email || "",
    parcels: [
      {
        quantity: num(row.pieces) ?? 1,
        weightKg: num(row.weight_kg) as number,
        lengthCm: num(row.length_cm) as number,
        widthCm: num(row.width_cm) as number,
        heightCm: num(row.height_cm) as number,
        items: [
          {
            description: row.item_description ?? "",
            category: row.item_category || "general",
            quantity: num(row.item_quantity) ?? 1,
            declaredValueMinor: majorToMinorStrict(row.declared_value),
            hsCode: row.hs_code || undefined,
          },
        ],
      },
    ],
  };
}

const PATH_TO_COLUMN: [RegExp, BulkColumnKey][] = [
  [/^reference/, "reference"],
  [/^originCityId/, "origin_city"],
  [/^destinationCityId/, "destination_city"],
  [/^serviceTier/, "service_tier"],
  [/^handover/, "handover"],
  [/^pickupAddress\.name/, "sender_name"],
  [/^pickupAddress\.phone/, "sender_phone"],
  [/^pickupAddress\.line1/, "sender_line1"],
  [/^pickupAddress\.line2/, "sender_line2"],
  [/^pickupAddress\.city/, "sender_city"],
  [/^pickupAddress\.countryCode/, "sender_country"],
  [/^deliveryAddress\.name/, "recipient_name"],
  [/^deliveryAddress\.phone/, "recipient_phone"],
  [/^deliveryAddress\.line1/, "recipient_line1"],
  [/^deliveryAddress\.line2/, "recipient_line2"],
  [/^deliveryAddress\.city/, "recipient_city"],
  [/^deliveryAddress\.countryCode/, "recipient_country"],
  [/^receiverEmail/, "recipient_email"],
  [/^parcels\.0\.quantity/, "pieces"],
  [/^parcels\.0\.weightKg/, "weight_kg"],
  [/^parcels\.0\.lengthCm/, "length_cm"],
  [/^parcels\.0\.widthCm/, "width_cm"],
  [/^parcels\.0\.heightCm/, "height_cm"],
  [/^parcels\.0\.items\.0\.description/, "item_description"],
  [/^parcels\.0\.items\.0\.category/, "item_category"],
  [/^parcels\.0\.items\.0\.quantity/, "item_quantity"],
  [/^parcels\.0\.items\.0\.declaredValueMinor/, "declared_value"],
  [/^parcels\.0\.items\.0\.hsCode/, "hs_code"],
];

const FRIENDLY: Partial<Record<BulkColumnKey, string>> = {
  sender_phone: "Enter a valid phone number.",
  recipient_phone: "Enter a valid phone number.",
  service_tier: `Use one of: ${SERVICE_TIERS.join(", ")}.`,
  declared_value: "Enter the value as a number, e.g. 45000.00.",
  sender_country: "Use a two-letter country code, e.g. NG.",
  recipient_country: "Use a two-letter country code, e.g. NG.",
  handover: "Use pickup or drop_off.",
  recipient_email: "Enter a valid email or leave it blank.",
};

/** Field errors keyed by spreadsheet column, for inline fixes. Empty when the row is valid. */
export function validateBulkRow(row: BulkRow, sender?: DefaultSender | null): Partial<Record<BulkColumnKey, string>> {
  const result = accountBookingSchema.safeParse(rowToBooking(row, sender));
  if (result.success) return {};
  const errors: Partial<Record<BulkColumnKey, string>> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join(".");
    const key = PATH_TO_COLUMN.find(([re]) => re.test(path))?.[1];
    if (!key || errors[key]) continue;
    const blank = !(row[key] ?? "").trim();
    errors[key] = blank && BULK_COLUMNS.find((c) => c.key === key)?.required ? "Required." : (FRIENDLY[key] ?? issue.message);
  }
  if (!Object.keys(errors).length) errors.reference = result.error.issues[0]?.message ?? "Check this row.";
  return errors;
}

/** CSV template with the header row and one example row. */
export function templateCsv(): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [BULK_COLUMNS.map((c) => esc(c.header)).join(","), BULK_COLUMNS.map((c) => esc(c.example)).join(",")].join("\r\n") + "\r\n";
}

/** RFC 4180 CSV parser shared with finance reconciliation. */
export { parseCsv as parseCsvText } from "@/lib/finance/reconcile";
