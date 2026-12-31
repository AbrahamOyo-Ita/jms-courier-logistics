import "server-only";

import { z } from "zod";
import { API_BASE_URL, WEBHOOK_EVENTS } from "@/lib/developers/openapi";
import { webhookUrlProblem } from "@/lib/developers/webhook-url";
import { accountBookingSchema, type AccountBookingInput } from "@/lib/merchant/booking-schema";
import { SERVICE_TIERS } from "@/lib/network/types";
import { PARCEL_TYPES, quoteRequestSchema } from "@/lib/quotes/schema";
import { EXCEPTIONS, MILESTONES, STATUS_META, type ShipmentStatus } from "@/lib/tracking/statuses";
import { TRACKING_ID_PATTERN } from "@/lib/tracking/tracking-id";
import { adminDb } from "@/server/db";
import { sizeText } from "@/lib/labels/ticket";
import { labelParty, loadShipmentLabels, renderLabels, type LabelData } from "@/server/documents/labels";
import { bookOnAccount, lockQuotes, priceAccountBookings, type PricedBooking } from "@/server/merchant/booking";
import { getNetwork } from "@/server/network/repository";
import { quoteShipment } from "@/server/quotes/quote-service";
import { ApiError, invalid, type ApiKeyContext } from "./http";
import { endpointPublicId, endpointUuid, generateWebhookSecret, quotePublicId, quoteUuid } from "./keys";
import { enqueueSandboxEvent } from "./webhooks";

const money = (amount: number, currency: string) => ({ amount, currency });
const labelUrl = (trackingId: string) => `${API_BASE_URL}/shipments/${trackingId}/label`;
const STATUSES = [...MILESTONES, ...EXCEPTIONS] as readonly string[];

function trackingIdParam(raw: string) {
  if (!TRACKING_ID_PATTERN.test(raw)) throw new ApiError(404, "not_found", "No shipment with that tracking ID on your account.");
  return raw;
}

/* --------------------------------- Quotes --------------------------------- */

export async function createQuote(ctx: ApiKeyContext, body: unknown) {
  const parsed = quoteRequestSchema.safeParse(body);
  if (!parsed.success) throw invalid(parsed.error.issues);
  const net = await getNetwork();
  const result = quoteShipment(net, parsed.data);
  if (!result.ok)
    throw result.reason === "unknown_city"
      ? invalid([{ path: ["originCityId"], message: "Unknown origin or destination city ID." }])
      : new ApiError(422, "route_not_serviceable", "No active route between these cities. Nothing was quoted.");
  // Seeded rates awaiting JMS sign-off are never offered through the API.
  const options = result.options
    .filter((o) => !o.placeholder)
    .map((o) => ({
      routeId: o.routeId,
      tier: o.tier,
      transitDaysMin: o.transitDaysMin,
      transitDaysMax: o.transitDaysMax,
      requiresCustoms: result.international,
      total: money(o.breakdown.total, o.breakdown.currency),
      lines: o.breakdown.lines.map((l) => ({ code: l.code, label: l.label, amount: money(l.amount, o.breakdown.currency) })),
    }));
  if (!options.length)
    throw new ApiError(422, "route_not_serviceable", "This route's rates are awaiting JMS approval. Nothing was quoted.");
  const chargeable = result.options.find((o) => !o.placeholder)!.breakdown.chargeableGrams;
  const expiresAt = new Date(Date.now() + 30 * 60_000);
  const { data, error } = await adminDb()
    .from("api_quotes")
    .insert({ organization_id: ctx.orgId, mode: ctx.mode, request: parsed.data, options, expires_at: expiresAt.toISOString() })
    .select("id,created_at")
    .single();
  if (error || !data) throw new ApiError(500, "server_error", "The quote could not be saved.");
  return Response.json({
    id: quotePublicId(data.id),
    originCityId: parsed.data.originCityId,
    destinationCityId: parsed.data.destinationCityId,
    chargeableWeightGrams: chargeable,
    options,
    createdAt: new Date(data.created_at).toISOString(),
    expiresAt: expiresAt.toISOString(),
  });
}

/* -------------------------------- Shipments -------------------------------- */

const contact = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/, "Use E.164, e.g. +2348031234567."),
  email: z.email().optional(),
  address: z.object({
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2).max(120),
    region: z.string().max(120).optional(),
    postalCode: z.string().max(20).optional(),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
    landmark: z.string().max(200).optional(),
  }),
});
const shipmentCreateSchema = z.object({
  quoteId: z.string().optional(),
  originCityId: z.string().min(1),
  destinationCityId: z.string().min(1),
  tier: z.enum(SERVICE_TIERS),
  paymentMethod: z.enum(["wallet", "credit"]).default("wallet"),
  acceptDutiesAndTaxes: z.boolean().optional(),
  reference: z.string().trim().max(64).optional(),
  sender: contact,
  recipient: contact,
  parcels: z
    .array(
      z.object({
        weightKg: z.number().positive().max(1000),
        lengthCm: z.number().positive().max(300),
        widthCm: z.number().positive().max(300),
        heightCm: z.number().positive().max(300),
        parcelType: z.enum(PARCEL_TYPES),
      }),
    )
    .min(1)
    .max(20),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(3).max(200),
        quantity: z.number().int().min(1).max(10000),
        value: z.object({ amount: z.number().int().min(0), currency: z.enum(["NGN", "GHS"]) }),
        hsCode: z.string().max(20).optional(),
      }),
    )
    .min(1)
    .max(50),
});

function toBooking(b: z.infer<typeof shipmentCreateSchema>): AccountBookingInput {
  const addr = (c: z.infer<typeof contact>) => ({
    name: c.name,
    phone: c.phone,
    line1: c.address.line1,
    line2: [c.address.line2, c.address.landmark && `Landmark: ${c.address.landmark}`].filter(Boolean).join(", ") || undefined,
    city: c.address.city,
    countryCode: c.address.countryCode,
  });
  return {
    originCityId: b.originCityId,
    destinationCityId: b.destinationCityId,
    serviceTier: b.tier,
    handover: "pickup",
    reference: b.reference,
    pickupAddress: addr(b.sender),
    deliveryAddress: addr(b.recipient),
    receiverEmail: b.recipient.email ?? "",
    parcels: b.parcels.map((p, i) => ({
      quantity: 1,
      weightKg: p.weightKg,
      lengthCm: p.lengthCm,
      widthCm: p.widthCm,
      heightCm: p.heightCm,
      items:
        i === 0
          ? b.items.map((it) => ({
              description: it.description,
              category: "general",
              quantity: it.quantity,
              declaredValueMinor: it.value.amount,
              hsCode: it.hsCode,
            }))
          : [],
    })),
  };
}

async function quotedAmount(ctx: ApiKeyContext, quoteId: string, b: z.infer<typeof shipmentCreateSchema>) {
  const id = quoteUuid(quoteId);
  if (!id) throw invalid([{ path: ["quoteId"], message: "Unknown quote ID." }]);
  const { data: q } = await adminDb()
    .from("api_quotes")
    .select("request,options,expires_at,mode")
    .eq("id", id)
    .eq("organization_id", ctx.orgId)
    .maybeSingle();
  if (!q || q.mode !== ctx.mode) throw invalid([{ path: ["quoteId"], message: "Unknown quote ID." }]);
  if (new Date(q.expires_at).getTime() < Date.now())
    throw invalid([{ path: ["quoteId"], message: "The quote has expired. Request a new one." }]);
  const r = q.request as z.infer<typeof quoteRequestSchema>;
  const p = b.parcels[0]!;
  if (
    r.originCityId !== b.originCityId ||
    r.destinationCityId !== b.destinationCityId ||
    b.parcels.length !== 1 ||
    r.weightKg !== p.weightKg ||
    r.lengthCm !== p.lengthCm ||
    r.widthCm !== p.widthCm ||
    r.heightCm !== p.heightCm
  )
    throw invalid([{ path: ["quoteId"], message: "The cities or parcel differ from the quote. Omit quoteId or request a new quote." }]);
  const option = (q.options as { tier: string; total: { amount: number } }[]).find((o) => o.tier === b.tier);
  if (!option) throw invalid([{ path: ["tier"], message: "This tier was not in the quote." }]);
  return option.total.amount;
}

async function price(ctx: ApiKeyContext, b: z.infer<typeof shipmentCreateSchema>) {
  const [result] = await priceAccountBookings([toBooking(b)]);
  if (!result!.ok) {
    if (result!.code === "invalid_request") throw invalid([{ path: ["body"], message: result!.message }]);
    if (result!.code === "prohibited_item" || result!.code === "review_required")
      throw new ApiError(422, "prohibited_item", result!.message);
    throw new ApiError(422, "route_not_serviceable", result!.message);
  }
  if (result!.international && b.acceptDutiesAndTaxes !== true)
    throw new ApiError(
      422,
      "duties_not_accepted",
      "This shipment crosses a border. Send acceptDutiesAndTaxes: true to confirm duties and taxes are not included. Nothing was booked.",
    );
  const amount = b.quoteId ? await quotedAmount(ctx, b.quoteId, b) : result!.amountMinor;
  return { priced: result as PricedBooking, amount };
}

type Row = {
  tracking_id: string;
  status: string;
  client_reference: string | null;
  origin_city_id: string;
  destination_city_id: string;
  paid_amount_minor: number | null;
  paid_currency: string | null;
  created_at: string;
  routes?: { service_tier: string } | null;
};
const serialize = (s: Row) => ({
  trackingId: s.tracking_id,
  status: s.status,
  tier: s.routes?.service_tier ?? null,
  reference: s.client_reference,
  originCityId: s.origin_city_id,
  destinationCityId: s.destination_city_id,
  total: money(Number(s.paid_amount_minor ?? 0), s.paid_currency ?? "NGN"),
  labelUrl: labelUrl(s.tracking_id),
  createdAt: new Date(s.created_at).toISOString(),
});
type SandboxRow = {
  tracking_id: string;
  status: string;
  tier: string;
  client_reference: string | null;
  origin_city_id: string;
  destination_city_id: string;
  total_minor: number;
  currency: string;
  created_at: string;
};
const serializeSandbox = (s: SandboxRow) => ({
  trackingId: s.tracking_id,
  status: s.status,
  tier: s.tier,
  reference: s.client_reference,
  originCityId: s.origin_city_id,
  destinationCityId: s.destination_city_id,
  total: money(Number(s.total_minor), s.currency),
  labelUrl: labelUrl(s.tracking_id),
  createdAt: new Date(s.created_at).toISOString(),
});
const SHIPMENT_COLUMNS =
  "id,tracking_id,status,client_reference,origin_city_id,destination_city_id,paid_amount_minor,paid_currency,created_at,routes(service_tier)";
const SANDBOX_COLUMNS =
  "id,tracking_id,status,tier,client_reference,origin_city_id,destination_city_id,total_minor,currency,created_at";

export async function createShipment(ctx: ApiKeyContext, body: unknown) {
  const parsed = shipmentCreateSchema.safeParse(body);
  if (!parsed.success) throw invalid(parsed.error.issues);
  const b = parsed.data;
  const check = accountBookingSchema.safeParse(toBooking(b));
  if (!check.success) throw invalid(check.error.issues);
  const { priced, amount } = await price(ctx, b);
  const db = adminDb();

  if (ctx.mode === "test") {
    const [o, d] = [priced.booking.pickupAddress.countryCode, priced.booking.deliveryAddress.countryCode];
    for (let attempt = 0; attempt < 5; attempt++) {
      const trackingId = `JMS-${o}-${d}-9${String(Math.floor(Math.random() * 100000)).padStart(5, "0")}`;
      const { data, error } = await db
        .from("api_sandbox_shipments")
        .insert({
          organization_id: ctx.orgId,
          tracking_id: trackingId,
          tier: b.tier,
          client_reference: b.reference ?? null,
          origin_city_id: b.originCityId,
          destination_city_id: b.destinationCityId,
          total_minor: amount,
          currency: priced.currency,
          request: b,
        })
        .select(SANDBOX_COLUMNS)
        .single();
      if (error?.code === "23505") continue;
      if (error || !data) throw new ApiError(500, "server_error", "The sandbox shipment could not be saved.");
      await enqueueSandboxEvent(ctx.orgId, "shipment.booked", {
        trackingId,
        reference: b.reference ?? null,
        status: "booked",
      });
      return Response.json(serializeSandbox(data as SandboxRow), { status: 201 });
    }
    throw new ApiError(500, "server_error", "Could not allocate a sandbox tracking ID. Retry.");
  }

  const { data: key } = await db.from("api_keys").select("created_by").eq("id", ctx.keyId).single();
  const quoteIds = await lockQuotes([priced], { userId: key!.created_by, orgId: ctx.orgId }, [amount]);
  const reference = ctx.idempotencyKey ? `api:${ctx.keyId}:${ctx.idempotencyKey}` : `api:${crypto.randomUUID()}`;
  const booked = await bookOnAccount({ quoteIds, method: b.paymentMethod, reference, orgId: ctx.orgId, channel: "api" });
  if (!booked.ok) {
    if (booked.error === "insufficient_funds")
      throw new ApiError(402, "insufficient_funds", "The business wallet balance is below the shipment total. Nothing was booked.");
    if (booked.error === "credit_limit")
      throw new ApiError(402, "credit_limit_exceeded", "This booking would exceed your credit limit. Nothing was booked.");
    if (booked.error === "not_approved") throw new ApiError(403, "forbidden", "Your business account is not approved.");
    throw new ApiError(500, "server_error", "The booking could not be completed. Nothing was charged.");
  }
  const { data: shipment } = await db
    .from("shipments")
    .select(SHIPMENT_COLUMNS)
    .eq("id", booked.shipments[0]!.shipmentId)
    .single();
  return Response.json(serialize(shipment as unknown as Row), { status: 201 });
}

function decodeCursor(raw: string | null): { at: string; id: string } | null {
  if (!raw) return null;
  try {
    const [at, id] = Buffer.from(raw, "base64url").toString("utf8").split("|");
    if (!at || !id || Number.isNaN(Date.parse(at)) || !/^[0-9a-f-]{36}$/.test(id)) return null;
    return { at, id };
  } catch {
    return null;
  }
}
const encodeCursor = (at: string, id: string) => Buffer.from(`${at}|${id}`).toString("base64url");

export async function listShipments(ctx: ApiKeyContext, request: Request) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const reference = url.searchParams.get("reference");
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw === null ? 25 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw invalid([{ path: ["limit"], message: "Use a whole number from 1 to 100." }]);
  if (status && !STATUSES.includes(status)) throw invalid([{ path: ["status"], message: "Unknown status." }]);
  const cursorRaw = url.searchParams.get("cursor");
  const cursor = decodeCursor(cursorRaw);
  if (cursorRaw && !cursor) throw invalid([{ path: ["cursor"], message: "Invalid cursor." }]);
  const table = ctx.mode === "test" ? "api_sandbox_shipments" : "shipments";
  let q = adminDb()
    .from(table)
    .select(ctx.mode === "test" ? SANDBOX_COLUMNS : SHIPMENT_COLUMNS)
    .eq("organization_id", ctx.orgId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (status) q = q.eq("status", status);
  if (reference) q = q.eq("client_reference", reference);
  if (cursor) q = q.or(`created_at.lt.${cursor.at},and(created_at.eq.${cursor.at},id.lt.${cursor.id})`);
  const { data, error } = await q;
  if (error) throw new ApiError(500, "server_error", "Shipments could not be loaded.");
  const rows = (data ?? []) as unknown as (Row & SandboxRow & { id: string })[];
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return Response.json({
    data: page.map((r) => (ctx.mode === "test" ? serializeSandbox(r) : serialize(r))),
    nextCursor: rows.length > limit && last ? encodeCursor(last.created_at, last.id) : null,
  });
}

async function findShipment(ctx: ApiKeyContext, trackingId: string) {
  const id = trackingIdParam(trackingId);
  const db = adminDb();
  if (ctx.mode === "test") {
    const { data } = await db
      .from("api_sandbox_shipments")
      .select(SANDBOX_COLUMNS)
      .eq("organization_id", ctx.orgId)
      .eq("tracking_id", id)
      .maybeSingle();
    if (!data) throw new ApiError(404, "not_found", "No sandbox shipment with that tracking ID on your account.");
    return { sandbox: data as unknown as SandboxRow & { id: string } };
  }
  const { data } = await db
    .from("shipments")
    .select(SHIPMENT_COLUMNS + ",eta,route_id")
    .eq("organization_id", ctx.orgId)
    .eq("tracking_id", id)
    .maybeSingle();
  if (!data) throw new ApiError(404, "not_found", "No shipment with that tracking ID on your account.");
  return { live: data as unknown as Row & { id: string; eta: string | null; route_id: string | null } };
}

export async function getShipment(ctx: ApiKeyContext, trackingId: string) {
  const s = await findShipment(ctx, trackingId);
  return Response.json(s.sandbox ? serializeSandbox(s.sandbox) : serialize(s.live!));
}

export async function cancelShipment(ctx: ApiKeyContext, trackingId: string, body: unknown) {
  const parsed = z.object({ reason: z.string().trim().max(500).optional() }).optional().safeParse(body);
  if (!parsed.success) throw invalid(parsed.error.issues);
  const reason = parsed.data?.reason || "Cancelled through the API";
  const s = await findShipment(ctx, trackingId);
  const db = adminDb();
  if (s.sandbox) {
    if (s.sandbox.status !== "cancelled") {
      await db
        .from("api_sandbox_shipments")
        .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
        .eq("id", s.sandbox.id);
      await enqueueSandboxEvent(ctx.orgId, "shipment.cancelled", {
        trackingId: s.sandbox.tracking_id,
        reference: s.sandbox.client_reference,
        status: "cancelled",
        reason,
      });
    }
    return Response.json(serializeSandbox({ ...s.sandbox, status: "cancelled" }));
  }
  const { data: key } = await db.from("api_keys").select("created_by").eq("id", ctx.keyId).single();
  const { error } = await db.rpc("cancel_account_shipment", {
    p_shipment_id: s.live!.id,
    p_reason: reason,
    p_actor: key?.created_by ?? null,
  });
  if (error) {
    if (error.message?.includes("after collection"))
      throw new ApiError(422, "not_cancellable", "The shipment has already been collected and cannot be cancelled.");
    throw new ApiError(500, "server_error", "The shipment could not be cancelled.");
  }
  return Response.json(serialize({ ...s.live!, status: "cancelled" }));
}

export async function getLabel(ctx: ApiKeyContext, trackingId: string, request: Request) {
  const s = await findShipment(ctx, trackingId);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  let labels: LabelData[];
  if (s.sandbox) {
    const req = (
      await adminDb().from("api_sandbox_shipments").select("request").eq("id", s.sandbox.id).single()
    ).data?.request as z.infer<typeof shipmentCreateSchema>;
    const party = (cityId: string, c: z.infer<typeof contact>) => labelParty(cityId, { ...c.address, name: c.name, phone: c.phone });
    const sizes = new Set(req.parcels.map((p) => sizeText(p.lengthCm * 10, p.widthCm * 10, p.heightCm * 10)));
    labels = [
      {
        trackingId: s.sandbox.tracking_id,
        tier: req.tier,
        pieces: req.parcels.length,
        from: party(s.sandbox.origin_city_id, req.sender),
        to: party(s.sandbox.destination_city_id, req.recipient),
        weightKg: req.parcels.reduce((n, p) => n + p.weightKg, 0),
        size: sizes.size > 1 ? "Mixed sizes" : ([...sizes][0] ?? null),
        reference: s.sandbox.client_reference,
        handover: "pickup",
        marks: [],
        sandbox: true,
      },
    ];
  } else labels = await loadShipmentLabels([s.live!.id]);
  const pdf = await renderLabels(labels, origin);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${labels[0]!.trackingId}-label.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function getTracking(ctx: ApiKeyContext, trackingId: string) {
  const s = await findShipment(ctx, trackingId);
  const meta = (status: string) => STATUS_META[status as ShipmentStatus];
  if (s.sandbox) {
    const events = [
      { at: s.sandbox.created_at, status: "booked" },
      ...(s.sandbox.status === "cancelled" ? [{ at: new Date().toISOString(), status: "cancelled" }] : []),
    ];
    return Response.json({
      trackingId: s.sandbox.tracking_id,
      status: s.sandbox.status,
      estimatedDelivery: null,
      events: events.map((e, i) => ({
        id: `evt_sandbox_${i + 1}`,
        status: e.status,
        label: meta(e.status)?.label ?? e.status,
        description: meta(e.status)?.description,
        occurredAt: new Date(e.at).toISOString(),
      })),
    });
  }
  const live = s.live!;
  const db = adminDb();
  const [{ data: events }, { data: route }] = await Promise.all([
    db
      .from("tracking_events")
      .select("id,status,city,country_code,note,correction_of,occurred_at")
      .eq("shipment_id", live.id)
      .order("occurred_at")
      .order("id"),
    live.route_id
      ? db.from("routes").select("transit_days_min,transit_days_max").eq("id", live.route_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const created = new Date(live.created_at);
  const day = (n: number) => new Date(created.getTime() + n * 86_400_000).toISOString().slice(0, 10);
  return Response.json({
    trackingId: live.tracking_id,
    status: live.status,
    estimatedDelivery: route ? { from: day(route.transit_days_min), to: day(route.transit_days_max) } : null,
    events: (events ?? []).map((e) => ({
      id: `evt_${String(e.id).replace(/-/g, "")}`,
      status: e.status,
      label: meta(e.status)?.label ?? e.status,
      description: meta(e.status)?.description,
      ...(e.city ? { city: e.city } : {}),
      ...(e.country_code ? { countryCode: e.country_code } : {}),
      // Notes are shown only where they explain a correction or an exception.
      ...(e.note && (e.correction_of || (EXCEPTIONS as readonly string[]).includes(e.status) || e.status === "cancelled")
        ? { reason: e.note }
        : {}),
      occurredAt: new Date(e.occurred_at).toISOString(),
    })),
  });
}

/* --------------------------------- Webhooks -------------------------------- */

const endpointJson = (e: { id: string; url: string; events: string[]; created_at: string }, secret?: string) => ({
  id: endpointPublicId(e.id),
  url: e.url,
  events: e.events,
  ...(secret ? { secret } : {}),
  createdAt: new Date(e.created_at).toISOString(),
});

export async function listWebhooks(ctx: ApiKeyContext) {
  const { data } = await adminDb()
    .from("webhook_endpoints")
    .select("id,url,events,created_at")
    .eq("organization_id", ctx.orgId)
    .eq("mode", ctx.mode)
    .is("deleted_at", null)
    .order("created_at");
  return Response.json({ data: (data ?? []).map((e) => endpointJson(e)) });
}

export const webhookCreateSchema = z.object({
  url: z.string().max(500),
  events: z
    .array(z.enum(WEBHOOK_EVENTS.map((e) => e.type) as [string, ...string[]]))
    .min(1)
    .max(WEBHOOK_EVENTS.length),
});

export async function createWebhook(ctx: ApiKeyContext, body: unknown) {
  const parsed = webhookCreateSchema.safeParse(body);
  if (!parsed.success) throw invalid(parsed.error.issues);
  const problem = webhookUrlProblem(parsed.data.url);
  if (problem) throw invalid([{ path: ["url"], message: problem }]);
  const db = adminDb();
  const { count } = await db
    .from("webhook_endpoints")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.orgId)
    .is("deleted_at", null);
  if ((count ?? 0) >= 20) throw invalid([{ path: ["url"], message: "Up to 20 endpoints per business." }]);
  const secret = generateWebhookSecret();
  const { data, error } = await db
    .from("webhook_endpoints")
    .insert({
      organization_id: ctx.orgId,
      url: parsed.data.url,
      events: [...new Set(parsed.data.events)],
      mode: ctx.mode,
      secret,
    })
    .select("id,url,events,created_at")
    .single();
  if (error || !data) throw new ApiError(500, "server_error", "The endpoint could not be saved.");
  return Response.json(endpointJson(data, secret), { status: 201 });
}

export async function deleteWebhook(ctx: ApiKeyContext, publicId: string) {
  const id = endpointUuid(publicId);
  if (!id) throw new ApiError(404, "not_found", "No webhook endpoint with that ID.");
  const { data } = await adminDb()
    .from("webhook_endpoints")
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq("id", id)
    .eq("organization_id", ctx.orgId)
    .eq("mode", ctx.mode)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (!data) throw new ApiError(404, "not_found", "No webhook endpoint with that ID.");
  return new Response(null, { status: 204 });
}
