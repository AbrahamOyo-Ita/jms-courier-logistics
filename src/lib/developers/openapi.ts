import { brand } from "@/lib/config/brand";
import type { NetworkSnapshot } from "@/lib/network/serviceability";
import { SERVICE_TIERS, TIER_META } from "@/lib/network/types";
import { PARCEL_TYPES } from "@/lib/quotes/schema";
import { EXCEPTIONS, MILESTONES, STATUS_META } from "@/lib/tracking/statuses";
import { TRACKING_ID_PATTERN } from "@/lib/tracking/tracking-id";
import { quoteShipment } from "@/server/quotes/quote-service";
import { WEBHOOK_EVENTS } from "./webhook-events";

/**
 * JMS public REST API, OpenAPI 3.1 (BUILD_PROMPT Phase 1B and Phase 7).
 *
 * This is the design the Phase 7 `/api/v1` implementation must follow; the API is
 * not live yet. Enumerations come from the real domain modules (service tiers,
 * parcel types, tracking statuses, tracking ID pattern) so the spec cannot drift
 * from them. Example prices are calculated by the real pricing engine from the
 * network passed in (the seeded rates are placeholders until JMS signs them off).
 *
 * Served as JSON at /business/developers/openapi.json and rendered at
 * /business/developers/reference.
 */

/* ------------------------------------ Types ------------------------------------ */

export type SchemaObject = {
  $ref?: string;
  type?: "object" | "array" | "string" | "integer" | "number" | "boolean" | readonly string[];
  title?: string;
  description?: string;
  format?: string;
  enum?: readonly (string | number)[];
  const?: string | number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  default?: unknown;
  properties?: Record<string, SchemaObject>;
  required?: readonly string[];
  items?: SchemaObject;
  additionalProperties?: boolean | SchemaObject;
  oneOf?: readonly SchemaObject[];
  readOnly?: boolean;
  examples?: readonly unknown[];
};

export type ParameterObject = {
  name: string;
  in: "path" | "query" | "header";
  required?: boolean;
  description?: string;
  schema: SchemaObject;
  example?: unknown;
};

export type MediaTypeObject = { schema: SchemaObject; example?: unknown };

export type ResponseObject = {
  description: string;
  headers?: Record<string, { description: string; schema: SchemaObject }>;
  content?: Record<string, MediaTypeObject>;
};

export type Ref = { $ref: string };

export type OperationObject = {
  operationId: string;
  summary: string;
  description?: string;
  tags: string[];
  parameters?: (ParameterObject | Ref)[];
  requestBody?: { required?: boolean; description?: string; content: Record<string, MediaTypeObject> };
  responses: Record<string, ResponseObject | Ref>;
  security?: Record<string, string[]>[];
};

export const HTTP_METHODS = ["get", "post", "put", "patch", "delete"] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];
export type PathItemObject = Partial<Record<HttpMethod, OperationObject>>;

export type OpenApiDocument = {
  openapi: "3.1.0";
  info: {
    title: string;
    version: string;
    summary?: string;
    description: string;
    contact?: { name: string; email: string; url: string };
  };
  servers: { url: string; description: string }[];
  tags: { name: string; description: string }[];
  security: Record<string, string[]>[];
  paths: Record<string, PathItemObject>;
  webhooks: Record<string, PathItemObject>;
  components: {
    securitySchemes: Record<string, { type: "http"; scheme: "bearer"; bearerFormat?: string; description: string }>;
    schemas: Record<string, SchemaObject>;
    parameters: Record<string, ParameterObject>;
    responses: Record<string, ResponseObject>;
  };
};

/* ---------------------------------- Constants ---------------------------------- */

/** Production base URL. The host is not confirmed by JMS yet (see docs/placeholders.md). */
export const API_BASE_URL = `${brand.website}/api/v1`;
export const API_BASE_URL_IS_PLACEHOLDER = true;
export const API_VERSION = "1.0.0";

/** Requests per minute per API key, test and live alike. Enforced in server/api/http.ts. */
export const RATE_LIMIT_PER_MINUTE = 120;

/** API key prefixes. Test keys hit the sandbox: no real pickups, no charges. */
export const API_KEY_PREFIX = { test: "jms_test_", live: "jms_live_" } as const;

export const SHIPMENT_STATUSES = [...MILESTONES, ...EXCEPTIONS] as const;

export { WEBHOOK_EVENTS, type WebhookEventType } from "./webhook-events";

/** Consistent error codes for every endpoint. */
export const API_ERRORS = [
  { status: 400, code: "invalid_request", meaning: "The body or query is malformed. `fieldErrors` says which fields." },
  { status: 401, code: "unauthorized", meaning: "The API key is missing, revoked or for the wrong mode." },
  { status: 403, code: "forbidden", meaning: "The key's account cannot use this resource or permission." },
  { status: 404, code: "not_found", meaning: "No shipment, quote or endpoint with that ID on your account." },
  {
    status: 409,
    code: "idempotency_conflict",
    meaning: "The Idempotency-Key was already used with a different request body.",
  },
  {
    status: 422,
    code: "route_not_serviceable",
    meaning: "No active route for this origin, destination and service tier. Nothing was booked.",
  },
  {
    status: 422,
    code: "prohibited_item",
    meaning: "An item description matched the prohibited goods list. Nothing was booked or charged.",
  },
  {
    status: 422,
    code: "duties_not_accepted",
    meaning:
      "The shipment crosses a border and acceptDutiesAndTaxes was not true. Duties and taxes are never included in JMS prices. Nothing was booked.",
  },
  { status: 422, code: "not_cancellable", meaning: "The shipment has already been collected and cannot be cancelled." },
  {
    status: 402,
    code: "insufficient_funds",
    meaning: "The business wallet balance is below the shipment total. Top up in the portal. Nothing was booked.",
  },
  {
    status: 402,
    code: "credit_limit_exceeded",
    meaning: "The booking would exceed your credit limit. Pay an open invoice or use the wallet. Nothing was booked.",
  },
  { status: 429, code: "rate_limited", meaning: "Too many requests. Wait for the number of seconds in Retry-After." },
  { status: 500, code: "server_error", meaning: "Something failed on our side. Retry with the same Idempotency-Key." },
] as const;

/* ----------------------------------- Examples ---------------------------------- */

export const EXAMPLE_TRACKING_ID = "JMS-GH-NG-000125";

/** The worked example used throughout the docs: one parcel from Accra to Lagos. */
export const EXAMPLE_QUOTE_REQUEST = {
  originCityId: "accra",
  destinationCityId: "lagos",
  weightKg: 2.5,
  lengthCm: 30,
  widthCm: 25,
  heightCm: 10,
  parcelType: "parcel",
} as const;

const exampleEvent = {
  id: "evt_01HZX5A1Q9",
  status: "in_transit",
  label: STATUS_META.in_transit.label,
  description: STATUS_META.in_transit.description,
  city: "Accra",
  countryCode: "GH",
  occurredAt: "2027-01-15T18:05:00Z",
};

export const EXAMPLE_WEBHOOK_PAYLOAD = {
  id: "whevt_01HZX5A1R2",
  type: "shipment.status_updated",
  createdAt: "2027-01-15T18:05:02Z",
  mode: "test",
  data: { trackingId: EXAMPLE_TRACKING_ID, reference: "ORDER-1042", event: exampleEvent },
} as const;

/** Example payloads priced by the real engine on the given network. */
export function buildExamples(net: NetworkSnapshot) {
  const result = quoteShipment(net, EXAMPLE_QUOTE_REQUEST);
  const options = result.ok
    ? result.options.map((o) => ({
        routeId: o.routeId,
        tier: o.tier,
        transitDaysMin: o.transitDaysMin,
        transitDaysMax: o.transitDaysMax,
        requiresCustoms: result.international,
        total: { amount: o.breakdown.total, currency: o.breakdown.currency },
        lines: o.breakdown.lines.map((l) => ({
          code: l.code,
          label: l.label,
          amount: { amount: l.amount, currency: o.breakdown.currency },
        })),
      }))
    : [];
  const first = options[0];
  const quote = {
    id: "quo_01HZX4M8K2",
    originCityId: EXAMPLE_QUOTE_REQUEST.originCityId,
    destinationCityId: EXAMPLE_QUOTE_REQUEST.destinationCityId,
    chargeableWeightGrams: result.ok ? (result.options[0]?.breakdown.chargeableGrams ?? 0) : 0,
    options,
    createdAt: "2027-01-15T09:30:00Z",
    expiresAt: "2027-01-15T10:00:00Z",
  };
  const currency = first?.total.currency ?? "GHS";
  const shipmentCreate = {
    quoteId: quote.id,
    originCityId: EXAMPLE_QUOTE_REQUEST.originCityId,
    destinationCityId: EXAMPLE_QUOTE_REQUEST.destinationCityId,
    tier: first?.tier ?? "air_express",
    paymentMethod: "wallet",
    acceptDutiesAndTaxes: true,
    reference: "ORDER-1042",
    sender: {
      name: "Sample Sender",
      phone: "+233200000000",
      email: "orders@example.com",
      address: { line1: "Sample street", city: "Accra", countryCode: "GH" },
    },
    recipient: {
      name: "Sample Recipient",
      phone: "+2348000000000",
      address: { line1: "Sample street", city: "Lagos", countryCode: "NG" },
    },
    parcels: [
      {
        weightKg: EXAMPLE_QUOTE_REQUEST.weightKg,
        lengthCm: EXAMPLE_QUOTE_REQUEST.lengthCm,
        widthCm: EXAMPLE_QUOTE_REQUEST.widthCm,
        heightCm: EXAMPLE_QUOTE_REQUEST.heightCm,
        parcelType: EXAMPLE_QUOTE_REQUEST.parcelType,
      },
    ],
    // The customer's own declared value for customs, not a JMS price.
    items: [{ description: "Cotton dresses", quantity: 3, value: { amount: 90_000, currency } }],
  };
  const shipment = {
    trackingId: EXAMPLE_TRACKING_ID,
    status: "booked",
    tier: shipmentCreate.tier,
    reference: shipmentCreate.reference,
    originCityId: quote.originCityId,
    destinationCityId: quote.destinationCityId,
    total: first?.total ?? { amount: 0, currency },
    labelUrl: `${API_BASE_URL}/shipments/${EXAMPLE_TRACKING_ID}/label`,
    createdAt: "2027-01-15T09:31:00Z",
  };
  return { quoteRequest: EXAMPLE_QUOTE_REQUEST, quote, shipmentCreate, shipment, event: exampleEvent };
}

/* ---------------------------------- Helpers ---------------------------------- */

const ref = (name: string): SchemaObject => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: SchemaObject, example?: unknown): Record<string, MediaTypeObject> => ({
  "application/json": example === undefined ? { schema } : { schema, example },
});
const errorResponses = (...names: string[]): Record<string, Ref> =>
  Object.fromEntries(
    names.map((n) => {
      const status = { BadRequest: "400", Unauthorized: "401", NotFound: "404", Unprocessable: "422" }[n] ?? "429";
      return [status, { $ref: `#/components/responses/${n}` }];
    }),
  );
const common = errorResponses("Unauthorized", "RateLimited");

/* ---------------------------------- Document ---------------------------------- */

export function buildOpenApiDocument(net: NetworkSnapshot): OpenApiDocument {
  const ex = buildExamples(net);
  const exampleShipment = ex.shipment;
  return {
    openapi: "3.1.0",
    info: {
      title: "JMS Courier & Logistics API",
      version: API_VERSION,
      summary: "Quotes, shipments, labels, tracking and webhooks.",
      description: [
        "Book and track JMS shipments from your own systems.",
        "",
        "**Access.** Create keys in the business portal under Developers. Test keys (sandbox) work as soon as your business account exists; live keys work once JMS approves the account. Limit: 120 requests a minute per key (see the `X-RateLimit-*` headers).",
        "",
        "- Money is always an integer in minor units (kobo for NGN, pesewas for GHS) with a currency code. Never a float.",
        "- Tracking IDs follow `JMS-{ORIGIN_ISO2}-{DEST_ISO2}-{6 digits}`, for example `JMS-NG-GH-000125`. They never change.",
        "- Every booking must match an active route (origin city, destination city, service tier). Otherwise the API returns `route_not_serviceable`.",
        "- Every item description is screened against the prohibited goods list before a shipment is created.",
      ].join("\n"),
      contact: { name: "JMS business team", email: brand.contact.email, url: `${brand.website}/business/developers` },
    },
    servers: [
      {
        url: API_BASE_URL,
        description:
          "Production and sandbox share one host; the API key prefix selects the mode. [PLACEHOLDER: confirm API host]",
      },
    ],
    tags: [
      { name: "Quotes", description: "Price a parcel on every service tier that serves a route." },
      { name: "Shipments", description: "Create, list, fetch and cancel shipments." },
      { name: "Labels", description: "4x6 inch shipping labels with Code 128 barcode and QR code." },
      { name: "Tracking", description: "The append-only event history of a shipment." },
      { name: "Webhooks", description: "Register endpoints that receive shipment events." },
    ],
    security: [{ apiKey: [] }],
    paths: {
      "/quotes": {
        post: {
          operationId: "createQuote",
          summary: "Get a quote",
          description:
            "Returns a price for each active service tier between two cities. If no active route exists the response is `422 route_not_serviceable`.",
          tags: ["Quotes"],
          requestBody: { required: true, content: json(ref("QuoteRequest"), ex.quoteRequest) },
          responses: {
            "200": { description: "Quote with one option per service tier.", content: json(ref("Quote"), ex.quote) },
            ...errorResponses("BadRequest", "Unprocessable"),
            ...common,
          },
        },
      },
      "/shipments": {
        get: {
          operationId: "listShipments",
          summary: "List shipments",
          description: "Newest first. Use `cursor` from the previous page to continue.",
          tags: ["Shipments"],
          parameters: [
            {
              name: "status",
              in: "query",
              description: "Only shipments currently in this status.",
              schema: ref("ShipmentStatus"),
            },
            { name: "reference", in: "query", description: "Your own order reference.", schema: { type: "string" } },
            { $ref: "#/components/parameters/Cursor" },
            { $ref: "#/components/parameters/Limit" },
          ],
          responses: {
            "200": {
              description: "A page of shipments.",
              content: json(ref("ShipmentList"), { data: [exampleShipment], nextCursor: null }),
            },
            ...common,
          },
        },
        post: {
          operationId: "createShipment",
          summary: "Create a shipment",
          description:
            "Books and pays for a shipment from your business wallet or credit line, and issues its tracking ID. Send an `Idempotency-Key` so a retry never books twice.",
          tags: ["Shipments"],
          parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
          requestBody: { required: true, content: json(ref("ShipmentCreate"), ex.shipmentCreate) },
          responses: {
            "201": { description: "Shipment booked.", content: json(ref("Shipment"), exampleShipment) },
            "402": { $ref: "#/components/responses/PaymentRequired" },
            "409": { $ref: "#/components/responses/Conflict" },
            ...errorResponses("BadRequest", "Unprocessable"),
            ...common,
          },
        },
      },
      "/shipments/{trackingId}": {
        get: {
          operationId: "getShipment",
          summary: "Get a shipment",
          tags: ["Shipments"],
          parameters: [{ $ref: "#/components/parameters/TrackingId" }],
          responses: {
            "200": { description: "The shipment.", content: json(ref("Shipment"), exampleShipment) },
            ...errorResponses("NotFound"),
            ...common,
          },
        },
      },
      "/shipments/{trackingId}/cancel": {
        post: {
          operationId: "cancelShipment",
          summary: "Cancel a shipment",
          description:
            "Only before collection. Refunds go back to the wallet or credit line that paid. Returns `422 not_cancellable` once collected.",
          tags: ["Shipments"],
          parameters: [
            { $ref: "#/components/parameters/TrackingId" },
            { $ref: "#/components/parameters/IdempotencyKey" },
          ],
          requestBody: {
            required: false,
            content: json(
              {
                type: "object",
                properties: {
                  reason: { type: "string", maxLength: 500, description: "Why the shipment was cancelled." },
                },
              },
              { reason: "Customer changed the order" },
            ),
          },
          responses: {
            "200": {
              description: "Cancelled.",
              content: json(ref("Shipment"), { ...exampleShipment, status: "cancelled" }),
            },
            ...errorResponses("NotFound", "Unprocessable"),
            ...common,
          },
        },
      },
      "/shipments/{trackingId}/label": {
        get: {
          operationId: "getLabel",
          summary: "Download a label",
          description: "A 4x6 inch PDF label with the tracking ID as a Code 128 barcode and a QR code.",
          tags: ["Labels"],
          parameters: [{ $ref: "#/components/parameters/TrackingId" }],
          responses: {
            "200": {
              description: "PDF label.",
              content: { "application/pdf": { schema: { type: "string", format: "binary" } } },
            },
            ...errorResponses("NotFound"),
            ...common,
          },
        },
      },
      "/tracking/{trackingId}": {
        get: {
          operationId: "getTracking",
          summary: "Track a shipment",
          description:
            "Every event, oldest first. Events are append-only: a correction is a new event with a reason, never an edit.",
          tags: ["Tracking"],
          parameters: [{ $ref: "#/components/parameters/TrackingId" }],
          responses: {
            "200": {
              description: "Current status and event history.",
              content: json(ref("Tracking"), {
                trackingId: EXAMPLE_TRACKING_ID,
                status: "in_transit",
                estimatedDelivery: { from: "2027-01-16", to: "2027-01-18" },
                events: [ex.event],
              }),
            },
            ...errorResponses("NotFound"),
            ...common,
          },
        },
      },
      "/webhooks": {
        get: {
          operationId: "listWebhookEndpoints",
          summary: "List webhook endpoints",
          tags: ["Webhooks"],
          responses: {
            "200": {
              description: "Your endpoints.",
              content: json({ type: "object", properties: { data: { type: "array", items: ref("WebhookEndpoint") } } }),
            },
            ...common,
          },
        },
        post: {
          operationId: "createWebhookEndpoint",
          summary: "Register a webhook endpoint",
          description: "The signing secret is returned once, in this response. Store it safely.",
          tags: ["Webhooks"],
          requestBody: {
            required: true,
            content: json(ref("WebhookEndpointCreate"), {
              url: "https://example.com/jms/webhooks",
              events: ["shipment.status_updated", "shipment.delivered"],
            }),
          },
          responses: {
            "201": {
              description: "Endpoint registered.",
              content: json(ref("WebhookEndpoint"), {
                id: "whe_01HZX6B0T4",
                url: "https://example.com/jms/webhooks",
                events: ["shipment.status_updated", "shipment.delivered"],
                secret: "whsec_example",
                createdAt: "2027-01-15T09:00:00Z",
              }),
            },
            ...errorResponses("BadRequest"),
            ...common,
          },
        },
      },
      "/webhooks/{endpointId}": {
        delete: {
          operationId: "deleteWebhookEndpoint",
          summary: "Delete a webhook endpoint",
          tags: ["Webhooks"],
          parameters: [
            { name: "endpointId", in: "path", required: true, schema: { type: "string" }, example: "whe_01HZX6B0T4" },
          ],
          responses: { "204": { description: "Deleted." }, ...errorResponses("NotFound"), ...common },
        },
      },
    },
    webhooks: Object.fromEntries(
      WEBHOOK_EVENTS.map((e) => [
        e.type,
        {
          post: {
            operationId: `webhook_${e.type.replace(".", "_")}`,
            summary: e.type,
            description: `${e.description} Verify the \`X-JMS-Signature\` header before trusting the body.`,
            tags: ["Webhooks"],
            requestBody: {
              required: true,
              content: json(ref("WebhookEvent"), { ...EXAMPLE_WEBHOOK_PAYLOAD, type: e.type }),
            },
            responses: { "200": { description: "Return any 2xx within 10 seconds to acknowledge." } },
          },
        } satisfies PathItemObject,
      ]),
    ),
    components: {
      securitySchemes: {
        apiKey: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "API key",
          description: `Send \`Authorization: Bearer <key>\`. Keys starting \`${API_KEY_PREFIX.test}\` use the sandbox; keys starting \`${API_KEY_PREFIX.live}\` book real shipments.`,
        },
      },
      parameters: {
        TrackingId: {
          name: "trackingId",
          in: "path",
          required: true,
          description: "The shipment's tracking ID.",
          schema: ref("TrackingId"),
          example: EXAMPLE_TRACKING_ID,
        },
        IdempotencyKey: {
          name: "Idempotency-Key",
          in: "header",
          required: false,
          description:
            "A unique value (for example a UUID) per logical request. Retries with the same key return the first result.",
          schema: { type: "string", maxLength: 255 },
        },
        Cursor: {
          name: "cursor",
          in: "query",
          description: "`nextCursor` from the previous page.",
          schema: { type: "string" },
        },
        Limit: {
          name: "limit",
          in: "query",
          description: "Page size.",
          schema: { type: "integer", minimum: 1, maximum: 100, default: 25 },
        },
      },
      responses: {
        BadRequest: { description: "Invalid request.", content: json(ref("Error"), errorExample("invalid_request")) },
        Unauthorized: {
          description: "Missing or invalid API key.",
          content: json(ref("Error"), errorExample("unauthorized")),
        },
        NotFound: { description: "Not found.", content: json(ref("Error"), errorExample("not_found")) },
        PaymentRequired: {
          description: "The wallet balance or credit line cannot cover the shipment. Nothing was booked.",
          content: json(ref("Error"), errorExample("insufficient_funds")),
        },
        Conflict: {
          description: "Idempotency key reused with a different body.",
          content: json(ref("Error"), errorExample("idempotency_conflict")),
        },
        Unprocessable: {
          description:
            "Valid request that cannot be fulfilled (route not serviceable, prohibited item, not cancellable).",
          content: json(ref("Error"), errorExample("route_not_serviceable")),
        },
        RateLimited: {
          description: "Rate limit reached.",
          headers: {
            "Retry-After": { description: "Seconds to wait before retrying.", schema: { type: "integer" } },
          },
          content: json(ref("Error"), errorExample("rate_limited")),
        },
      },
      schemas: {
        TrackingId: {
          type: "string",
          pattern: TRACKING_ID_PATTERN.source,
          description: "`JMS-{ORIGIN_ISO2}-{DEST_ISO2}-{6-digit sequence}`. Issued once at booking and never changed.",
          examples: [EXAMPLE_TRACKING_ID, "JMS-NG-NG-000431"],
        },
        Currency: { type: "string", enum: ["NGN", "GHS"], description: "ISO 4217 currency code." },
        Money: {
          type: "object",
          description: "An amount in minor units (kobo, pesewas) as an integer, with its currency. Never a float.",
          required: ["amount", "currency"],
          properties: {
            amount: { type: "integer", minimum: 0, description: "Minor units. 150000 NGN means ₦1,500.00." },
            currency: ref("Currency"),
          },
        },
        ServiceTier: {
          type: "string",
          enum: SERVICE_TIERS,
          description: SERVICE_TIERS.map((t) => `\`${t}\`: ${TIER_META[t].description}`).join(" "),
        },
        ParcelType: { type: "string", enum: PARCEL_TYPES },
        ShipmentStatus: {
          type: "string",
          enum: SHIPMENT_STATUSES,
          description: `Milestones in order: ${MILESTONES.join(", ")}. Exceptions: ${EXCEPTIONS.join(", ")}.`,
        },
        QuoteRequest: {
          type: "object",
          description: "Same fields and limits as the quote calculator on jmslogistics.com.",
          required: ["originCityId", "destinationCityId", "weightKg", "lengthCm", "widthCm", "heightCm", "parcelType"],
          additionalProperties: false,
          properties: {
            originCityId: { type: "string", minLength: 1, description: "City ID from the network, e.g. `accra`." },
            destinationCityId: { type: "string", minLength: 1, description: "City ID, e.g. `lagos`." },
            weightKg: { type: "number", exclusiveMinimum: 0, maximum: 1000 },
            lengthCm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
            widthCm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
            heightCm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
            parcelType: ref("ParcelType"),
          },
        },
        PriceLine: {
          type: "object",
          required: ["code", "label", "amount"],
          properties: {
            code: {
              type: "string",
              enum: ["base", "freight", "fuel", "customs_handling", "margin", "minimum_adjustment"],
            },
            label: { type: "string" },
            amount: ref("Money"),
          },
        },
        QuoteOption: {
          type: "object",
          required: ["routeId", "tier", "transitDaysMin", "transitDaysMax", "requiresCustoms", "total", "lines"],
          properties: {
            routeId: { type: "string" },
            tier: ref("ServiceTier"),
            transitDaysMin: { type: "integer", minimum: 0 },
            transitDaysMax: { type: "integer", minimum: 0 },
            requiresCustoms: { type: "boolean" },
            total: ref("Money"),
            lines: { type: "array", items: ref("PriceLine") },
          },
        },
        Quote: {
          type: "object",
          required: [
            "id",
            "originCityId",
            "destinationCityId",
            "chargeableWeightGrams",
            "options",
            "createdAt",
            "expiresAt",
          ],
          properties: {
            id: { type: "string", readOnly: true },
            originCityId: { type: "string" },
            destinationCityId: { type: "string" },
            chargeableWeightGrams: {
              type: "integer",
              description: "The greater of actual and volumetric weight, in grams.",
            },
            options: { type: "array", items: ref("QuoteOption") },
            createdAt: { type: "string", format: "date-time" },
            expiresAt: { type: "string", format: "date-time" },
          },
        },
        Address: {
          type: "object",
          required: ["line1", "city", "countryCode"],
          properties: {
            line1: { type: "string", maxLength: 200 },
            line2: { type: "string", maxLength: 200 },
            city: { type: "string" },
            region: { type: "string" },
            postalCode: { type: "string" },
            countryCode: { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166-1 alpha-2." },
            landmark: { type: "string", description: "Helps riders find the address." },
          },
        },
        Contact: {
          type: "object",
          required: ["name", "phone", "address"],
          properties: {
            name: { type: "string", maxLength: 120 },
            phone: { type: "string", description: "E.164, e.g. +2348031234567." },
            email: { type: "string", format: "email" },
            address: ref("Address"),
          },
        },
        Parcel: {
          type: "object",
          required: ["weightKg", "lengthCm", "widthCm", "heightCm", "parcelType"],
          properties: {
            weightKg: { type: "number", exclusiveMinimum: 0, maximum: 1000 },
            lengthCm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
            widthCm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
            heightCm: { type: "number", exclusiveMinimum: 0, maximum: 300 },
            parcelType: ref("ParcelType"),
          },
        },
        Item: {
          type: "object",
          description: "Each description is screened against the prohibited goods list.",
          required: ["description", "quantity", "value"],
          properties: {
            description: { type: "string", minLength: 3, maxLength: 200 },
            quantity: { type: "integer", minimum: 1 },
            value: ref("Money"),
            hsCode: { type: "string", description: "Optional customs tariff code for international shipments." },
          },
        },
        ShipmentCreate: {
          type: "object",
          required: ["originCityId", "destinationCityId", "tier", "sender", "recipient", "parcels", "items"],
          properties: {
            quoteId: {
              type: "string",
              description:
                "Book at a quoted price (valid 30 minutes, same cities and a single parcel matching the quote). Omit to price at booking time.",
            },
            originCityId: { type: "string", description: "City ID, e.g. `accra`." },
            destinationCityId: { type: "string", description: "City ID, e.g. `lagos`." },
            tier: ref("ServiceTier"),
            paymentMethod: {
              type: "string",
              enum: ["wallet", "credit"],
              default: "wallet",
              description: "Business wallet, or the post-paid credit line if JMS has approved one.",
            },
            acceptDutiesAndTaxes: {
              type: "boolean",
              description:
                "Required as true for international shipments (when the quote option has requiresCustoms). Confirms the sender knows duties, taxes and clearance fees are not included and are charged by destination customs before release.",
            },
            reference: { type: "string", maxLength: 64, description: "Your own order number." },
            sender: ref("Contact"),
            recipient: ref("Contact"),
            parcels: { type: "array", minItems: 1, items: ref("Parcel") },
            items: { type: "array", minItems: 1, items: ref("Item") },
          },
        },
        Shipment: {
          type: "object",
          required: ["trackingId", "status", "tier", "originCityId", "destinationCityId", "total", "createdAt"],
          properties: {
            trackingId: ref("TrackingId"),
            status: ref("ShipmentStatus"),
            tier: ref("ServiceTier"),
            reference: { type: ["string", "null"] },
            originCityId: { type: "string" },
            destinationCityId: { type: "string" },
            total: ref("Money"),
            labelUrl: { type: "string", format: "uri" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        ShipmentList: {
          type: "object",
          required: ["data", "nextCursor"],
          properties: {
            data: { type: "array", items: ref("Shipment") },
            nextCursor: { type: ["string", "null"] },
          },
        },
        TrackingEvent: {
          type: "object",
          required: ["id", "status", "label", "occurredAt"],
          properties: {
            id: { type: "string" },
            status: ref("ShipmentStatus"),
            label: { type: "string" },
            description: { type: "string" },
            city: { type: "string" },
            countryCode: { type: "string" },
            reason: { type: "string", description: "Present on corrections and exceptions." },
            occurredAt: { type: "string", format: "date-time" },
          },
        },
        Tracking: {
          type: "object",
          required: ["trackingId", "status", "events"],
          properties: {
            trackingId: ref("TrackingId"),
            status: ref("ShipmentStatus"),
            estimatedDelivery: {
              type: ["object", "null"],
              properties: { from: { type: "string", format: "date" }, to: { type: "string", format: "date" } },
            },
            events: { type: "array", items: ref("TrackingEvent") },
          },
        },
        WebhookEndpointCreate: {
          type: "object",
          required: ["url", "events"],
          properties: {
            url: { type: "string", format: "uri", description: "HTTPS only." },
            events: { type: "array", minItems: 1, items: { type: "string", enum: WEBHOOK_EVENTS.map((e) => e.type) } },
          },
        },
        WebhookEndpoint: {
          type: "object",
          required: ["id", "url", "events", "createdAt"],
          properties: {
            id: { type: "string" },
            url: { type: "string", format: "uri" },
            events: { type: "array", items: { type: "string", enum: WEBHOOK_EVENTS.map((e) => e.type) } },
            secret: { type: "string", description: "Signing secret. Only returned when the endpoint is created." },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        WebhookEvent: {
          type: "object",
          required: ["id", "type", "createdAt", "mode", "data"],
          properties: {
            id: { type: "string", description: "Unique per event. Use it to ignore duplicate deliveries." },
            type: { type: "string", enum: WEBHOOK_EVENTS.map((e) => e.type) },
            createdAt: { type: "string", format: "date-time" },
            mode: { type: "string", enum: ["test", "live"] },
            data: {
              type: "object",
              required: ["trackingId", "event"],
              properties: {
                trackingId: ref("TrackingId"),
                reference: { type: ["string", "null"] },
                event: ref("TrackingEvent"),
              },
            },
          },
        },
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["code", "message", "requestId"],
              properties: {
                code: { type: "string", enum: [...new Set(API_ERRORS.map((e) => e.code))] },
                message: { type: "string" },
                requestId: { type: "string", description: "Quote this when you contact support." },
                fieldErrors: {
                  type: "object",
                  additionalProperties: { type: "array", items: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
  };
}

function errorExample(code: (typeof API_ERRORS)[number]["code"]) {
  const e = API_ERRORS.find((x) => x.code === code)!;
  return { error: { code, message: e.meaning.replace(/`/g, ""), requestId: "req_01HZX7C3V8" } };
}

/* --------------------------------- Utilities --------------------------------- */

/** Resolve a local `#/…` JSON pointer against the document. */
export function resolveRef<T = unknown>(doc: OpenApiDocument, pointer: string): T | undefined {
  if (!pointer.startsWith("#/")) return undefined;
  let cur: unknown = doc;
  for (const raw of pointer.slice(2).split("/")) {
    const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (cur === null || typeof cur !== "object" || !(key in cur)) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur as T;
}

export function isRef(v: unknown): v is Ref {
  return typeof v === "object" && v !== null && "$ref" in v && typeof (v as Ref).$ref === "string";
}

export type OperationEntry = { path: string; method: HttpMethod; op: OperationObject };

/** Every path operation, in document order. */
export function listOperations(doc: OpenApiDocument): OperationEntry[] {
  const out: OperationEntry[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of HTTP_METHODS) {
      const op = item[method];
      if (op) out.push({ path, method, op });
    }
  }
  return out;
}

/** Operations grouped by their first tag, in the order of `doc.tags`. */
export function operationsByTag(doc: OpenApiDocument) {
  const ops = listOperations(doc);
  return doc.tags.map((t) => ({ tag: t, operations: ops.filter((o) => o.op.tags[0] === t.name) }));
}

/** URL-safe anchor for an operation on the reference page. */
export function operationAnchor(operationId: string): string {
  return `op-${operationId.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}`;
}
