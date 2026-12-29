"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPortalSession } from "@/server/auth/session";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { requireMerchant } from "@/server/merchant/context";
import { addressSchema } from "@/lib/merchant/address-schema";

/**
 * Address book for customers (/app/addresses, personal) and businesses
 * (/biz/addresses, shared by the team; needs create_shipments). Writes use the
 * service role after the scope check; reads in the pages use RLS.
 */
type Scope = "personal" | "business";
type Result = { ok: true; message: string } | { ok: false; message: string };


async function owner(scope: Scope): Promise<{ ok: true; userId: string; orgId: string | null } | { ok: false; message: string }> {
  if (scope === "business") {
    const access = await requireMerchant("create_shipments", { approved: false });
    if (!access.ok) return access;
    return { ok: true, userId: access.ctx.userId, orgId: access.ctx.org.id };
  }
  const session = await getPortalSession();
  if (session.kind !== "user" || !adminConfigured()) return { ok: false, message: "Sign in to manage addresses." };
  return { ok: true, userId: session.user.id, orgId: null };
}

function row(a: z.infer<typeof addressSchema>) {
  return {
    label: a.label,
    contact_name: a.contactName,
    phone: a.phone,
    email: a.email || null,
    line1: a.line1,
    line2: a.line2 || null,
    city: a.city,
    region: a.region || null,
    country_code: a.countryCode,
    postal_code: a.postalCode || null,
  };
}

const path = (scope: Scope) => (scope === "business" ? "/biz/addresses" : "/app/addresses");

export async function saveAddress(scope: Scope, input: unknown, id?: string): Promise<Result> {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the address." };
  const who = await owner(scope);
  if (!who.ok) return who;
  const db = adminDb();
  const makeDefault = scope === "personal" && parsed.data.isDefault;
  if (makeDefault)
    await db.from("addresses").update({ is_default: false }).eq("user_id", who.userId).is("organization_id", null);
  const values = { ...row(parsed.data), ...(scope === "personal" ? { is_default: Boolean(makeDefault) } : {}) };
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, message: "Address not found." };
    let q = db.from("addresses").update(values).eq("id", id);
    q = who.orgId ? q.eq("organization_id", who.orgId) : q.eq("user_id", who.userId).is("organization_id", null);
    const { data, error } = await q.select("id").maybeSingle();
    if (error || !data) return { ok: false, message: "Address not found." };
  } else {
    const { error } = await db
      .from("addresses")
      .insert({ ...values, user_id: who.userId, organization_id: who.orgId });
    if (error) return { ok: false, message: "Could not save the address." };
  }
  revalidatePath(path(scope));
  return { ok: true, message: "Address saved." };
}

export async function deleteAddress(scope: Scope, id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Address not found." };
  const who = await owner(scope);
  if (!who.ok) return who;
  let q = adminDb().from("addresses").delete().eq("id", id);
  q = who.orgId ? q.eq("organization_id", who.orgId) : q.eq("user_id", who.userId).is("organization_id", null);
  const { error } = await q;
  if (error) return { ok: false, message: "Could not delete the address." };
  revalidatePath(path(scope));
  return { ok: true, message: "Address deleted." };
}

/** Import already-validated rows (the client parses CSV/Excel and fixes errors inline). */
export async function importAddresses(
  scope: Scope,
  inputs: unknown,
): Promise<{ ok: true; imported: number } | { ok: false; message: string; row?: number }> {
  const list = z.array(z.unknown()).min(1).max(1000).safeParse(inputs);
  if (!list.success) return { ok: false, message: "Import between 1 and 1,000 addresses at a time." };
  const parsed = list.data.map((x) => addressSchema.safeParse(x));
  const bad = parsed.findIndex((p) => !p.success);
  if (bad >= 0) return { ok: false, message: "Fix the highlighted rows first.", row: bad + 1 };
  const who = await owner(scope);
  if (!who.ok) return who;
  const rows = parsed.map((p) => ({
    ...row(p.data!),
    user_id: who.userId,
    organization_id: who.orgId,
    is_default: false,
  }));
  const { error } = await adminDb().from("addresses").insert(rows);
  if (error) return { ok: false, message: "Could not import the addresses." };
  revalidatePath(path(scope));
  return { ok: true, imported: rows.length };
}
