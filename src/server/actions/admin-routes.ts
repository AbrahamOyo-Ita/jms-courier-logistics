"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

const roles = ["super_admin", "country_admin", "operations_manager"] as const;
const fail = (message: string) => ({ ok: false as const, message });

/** The public map, quote form and route tables are static pages: drop them so a change shows on the next visit. */
const refreshPublicNetwork = () => revalidatePath("/", "layout");

async function permittedOrigin(originCityId: string) {
  const scope = await getAdminScope();
  return scope.available && (scope.originCities === null || scope.originCities.includes(originCityId));
}

export async function createAdminRoute(input: unknown) {
  const schema = z.object({ originCityId: z.string().min(1), destinationCityId: z.string().min(1),
    serviceTier: z.enum(["express","standard","air_express","road","sea"]),
    transitDaysMin: z.number().int().min(0).max(365), transitDaysMax: z.number().int().min(0).max(365),
    notes: z.string().trim().max(1000).optional() });
  const parsed = schema.safeParse(input);
  if (!parsed.success || parsed.data.transitDaysMax < parsed.data.transitDaysMin) return fail("Check the route details.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot edit routes.");
  const p = parsed.data;
  if (!(await permittedOrigin(p.originCityId))) return fail("Origin is outside your scope.");
  const db = adminDb();
  const { data: cities } = await db.from("cities").select("id,country_code").in("id",[p.originCityId,p.destinationCityId]);
  if (cities?.length !== 2) return fail("Choose valid cities.");
  const origin = cities.find(c => c.id === p.originCityId)!;
  const destination = cities.find(c => c.id === p.destinationCityId)!;
  const id = `${p.originCityId}__${p.destinationCityId}__${p.serviceTier}`;
  const { error } = await db.from("routes").insert({ id, origin_city_id: p.originCityId,
    destination_city_id: p.destinationCityId, service_tier: p.serviceTier, is_active: false,
    transit_days_min: p.transitDaysMin, transit_days_max: p.transitDaysMax,
    requires_customs: origin.country_code !== destination.country_code, notes: p.notes ?? null });
  if (error) return fail(error.code === "23505" ? "This route already exists." : "Could not create the route.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "route_created",
    entityType: "route", entityId: id, after: p });
  revalidatePath("/admin/routes");
  return { ok: true as const, id };
}

export async function updateAdminRoute(input: unknown) {
  const schema = z.object({ id: z.string().min(1), isActive: z.boolean(),
    transitDaysMin: z.number().int().min(0).max(365), transitDaysMax: z.number().int().min(0).max(365),
    notes: z.string().trim().max(1000) });
  const parsed = schema.safeParse(input);
  if (!parsed.success || parsed.data.transitDaysMax < parsed.data.transitDaysMin) return fail("Check the route details.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot edit routes.");
  const db = adminDb();
  const { data: before } = await db.from("routes").select("*").eq("id",parsed.data.id).maybeSingle();
  if (!before || !(await permittedOrigin(before.origin_city_id))) return fail("Route is outside your scope.");
  const after = { is_active: parsed.data.isActive, transit_days_min: parsed.data.transitDaysMin,
    transit_days_max: parsed.data.transitDaysMax, notes: parsed.data.notes };
  const { error } = await db.from("routes").update(after).eq("id",before.id);
  if (error) return fail("Could not update the route.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "route_updated",
    entityType: "route", entityId: before.id, before, after });
  revalidatePath("/admin/routes"); revalidatePath(`/admin/routes/${before.id}`);
  refreshPublicNetwork();
  return { ok: true as const };
}

const money = z.string().regex(/^\d+(?:\.\d{1,2})?$/).refine(value => {
  const [whole, fraction = ""] = value.split(".");
  return Number.isSafeInteger(Number(whole) * 100 + Number(fraction.padEnd(2,"0")));
}, "Amount is too large.");
const asMinor = (value: string) => {
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2,"0"));
  return amount;
};

export async function createRateDraft(input: unknown) {
  const schema = z.object({ routeId: z.string().min(1), currency: z.enum(["NGN","GHS"]),
    basis: z.enum(["weight","cbm"]), baseRate: money, perUnitRate: money,
    minCharge: money, customsHandlingFee: money, routeRateMultiplierBps: z.number().int().min(1).max(100000),
    volumetricDivisor: z.number().int().min(1).max(100000), fuelSurchargeBps: z.number().int().min(0).max(100000),
    marginBps: z.number().int().min(0).max(100000), effectiveFrom: z.iso.datetime() });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail("Check every rate field.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot edit rates.");
  const p = parsed.data;
  const db = adminDb();
  const { data: route } = await db.from("routes").select("id,origin_city_id").eq("id",p.routeId).maybeSingle();
  if (!route || !(await permittedOrigin(route.origin_city_id))) return fail("Route is outside your scope.");
  const { data: city } = await db.from("cities").select("country_code,countries(currency)").eq("id",route.origin_city_id).single();
  const country = city?.countries as unknown as { currency: string } | undefined;
  if (country?.currency !== p.currency) return fail("Currency must match the origin country.");
  const { data: previous } = await db.from("rate_cards").select("version").eq("route_id",p.routeId)
    .order("version", { ascending: false }).limit(1).maybeSingle();
  const row = { route_id: p.routeId, version: (previous?.version ?? 0) + 1, currency: p.currency, basis: p.basis,
    base_rate: asMinor(p.baseRate), per_unit_rate: asMinor(p.perUnitRate), min_charge: asMinor(p.minCharge),
    customs_handling_fee: asMinor(p.customsHandlingFee), route_rate_multiplier_bps: p.routeRateMultiplierBps,
    volumetric_divisor: p.volumetricDivisor, fuel_surcharge_bps: p.fuelSurchargeBps,
    margin_bps: p.marginBps, effective_from: p.effectiveFrom,
    placeholder: false, is_published: false, created_by: access.actor.id };
  const { data: created, error } = await db.from("rate_cards").insert(row).select("id").single();
  if (error || !created) return fail("Could not save a new version. Refresh and try again.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "rate_draft_created",
    entityType: "rate_card", entityId: created.id, after: row });
  revalidatePath(`/admin/routes/${p.routeId}`);
  return { ok: true as const, id: created.id };
}

export async function publishRateDraft(id: string) {
  if (!z.uuid().safeParse(id).success) return fail("Invalid rate card.");
  const access = await requireStaffActor(roles);
  if (!access.ok) return fail("You cannot publish rates.");
  const db = adminDb();
  const { data: before } = await db.from("rate_cards").select("*").eq("id",id).maybeSingle();
  if (!before) return fail("Rate card not found.");
  const { data: route } = await db.from("routes").select("origin_city_id").eq("id",before.route_id).single();
  if (!route || !(await permittedOrigin(route.origin_city_id))) return fail("Route is outside your scope.");
  const { error } = await db.rpc("publish_rate_card", { p_rate_card_id: id });
  if (error) return fail("Could not publish this version. Check its effective date.");
  await recordAudit({ actorId: access.actor.id, actorRoles: access.actor.roles, action: "rate_published",
    entityType: "rate_card", entityId: id, before, after: { is_published: true } });
  revalidatePath(`/admin/routes/${before.route_id}`);
  refreshPublicNetwork();
  return { ok: true as const };
}
