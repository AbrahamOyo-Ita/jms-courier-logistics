#!/usr/bin/env node
/**
 * Demo data for a STAGING walkthrough (Phase 9). Never for production.
 *
 *   node --env-file=.env.staging scripts/demo-data.mjs --staging
 *
 * Creates one account per role (emails end in @demo.jmslogistics.test, which can never
 * receive mail), an approved business, an approved courier company, an approved rider,
 * a few booked shipments, a claim, a support ticket and a Buy & Ship request. Prints the
 * sign-in details at the end. Safe to re-run: existing demo accounts are reused.
 *
 * Production protection, in layers:
 * 1. refuses without --staging;
 * 2. refuses when VERCEL_ENV is "production" or NEXT_PUBLIC_SITE_URL is the live domain;
 * 3. /admin/launch flags any @demo.jmslogistics.test account found in a database.
 * To clear staging completely: `supabase db reset --linked` against the STAGING project.
 */
import { randomBytes, randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const DEMO_DOMAIN = "demo.jmslogistics.test";

function refuse(message) {
  console.error(`Refusing to seed demo data: ${message}`);
  process.exit(1);
}

if (!process.argv.includes("--staging")) refuse("pass --staging to confirm this is a staging project.");
if (process.env.VERCEL_ENV === "production") refuse("VERCEL_ENV is production.");
if (/^https:\/\/(www\.)?jmslogistics\.com\/?$/.test(process.env.NEXT_PUBLIC_SITE_URL ?? ""))
  refuse("NEXT_PUBLIC_SITE_URL is the live site. Use the staging project's environment file.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey) refuse("set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.");

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const password = process.env.DEMO_PASSWORD || `Demo-${randomBytes(9).toString("base64url")}`;

const PEOPLE = [
  { key: "customer", name: "Ada Okafor (demo)", phone: "+2348000000001" },
  { key: "merchant", name: "Tunde Bello (demo)", phone: "+2348000000002" },
  { key: "rider", name: "Emeka Udo (demo)", phone: "+2348000000003" },
  { key: "partner", name: "Grace Mensah (demo)", phone: "+233200000004" },
  { key: "super-admin", name: "Demo Super Admin", staff: ["super_admin"] },
  { key: "ops", name: "Demo Operations", staff: ["operations_manager"] },
  { key: "hub", name: "Demo Hub Manager", staff: ["office_manager"], office: "calabar-head-office" },
  { key: "finance", name: "Demo Finance", staff: ["finance_officer"] },
  { key: "support", name: "Demo Support", staff: ["support_agent"] },
];

async function must(label, promise) {
  const { data, error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

async function findUser(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function ensureUser(p) {
  const email = `${p.key}@${DEMO_DOMAIN}`;
  const existing = await findUser(email);
  if (existing) {
    await must(`reset password ${email}`, admin.auth.admin.updateUserById(existing.id, { password }));
    return { ...p, email, id: existing.id };
  }
  const user = await must(
    `create ${email}`,
    admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: p.name },
      app_metadata: { demo: true },
    }),
  );
  return { ...p, email, id: user.user.id };
}

const trackingId = () => `JMS-NG-NG-8${String(randomInt(0, 100000)).padStart(5, "0")}`;

async function main() {
  console.log("Seeding demo data into", new URL(url).host);
  const users = {};
  for (const p of PEOPLE) users[p.key] = await ensureUser(p);
  const id = (k) => users[k].id;

  for (const p of PEOPLE) {
    await must(
      `profile ${p.key}`,
      admin.from("profiles").update({ full_name: p.name, phone: p.phone ?? null, country_code: p.key === "partner" ? "GH" : "NG", onboarded_at: new Date().toISOString(), terms_accepted_at: new Date().toISOString() }).eq("id", users[p.key].id),
    );
    for (const role of p.staff ?? [])
      await admin.from("user_roles").upsert({ user_id: users[p.key].id, role, office_id: p.office ?? null }, { onConflict: "user_id,role,country_code,office_id", ignoreDuplicates: true });
  }
  await admin.from("user_roles").upsert({ user_id: id("customer"), role: "customer" }, { onConflict: "user_id,role,country_code,office_id", ignoreDuplicates: true });

  // Approved business with the merchant as owner.
  let { data: biz } = await admin.from("organizations").select("id").eq("created_by", id("merchant")).eq("kind", "merchant").maybeSingle();
  if (!biz) {
    biz = await must("business", admin.from("organizations").insert({ kind: "merchant", name: "Demo Stores Ltd", business_type: "E-commerce", country_code: "NG", address: "Demo address, Lagos", status: "submitted", submitted_at: new Date().toISOString(), created_by: id("merchant") }).select("id").single());
    await must("business owner", admin.from("organization_members").insert({ organization_id: biz.id, user_id: id("merchant"), role: "merchant_owner", permissions: ["create_shipments", "view_billing", "manage_team", "manage_api"] }));
    await must("approve business", admin.from("organizations").update({ status: "approved", reviewed_by: id("super-admin"), reviewed_at: new Date().toISOString() }).eq("id", biz.id));
  }

  // Approved courier company (approval grants partner_admin through a trigger).
  let { data: partner } = await admin.from("organizations").select("id").eq("created_by", id("partner")).eq("kind", "partner").maybeSingle();
  if (!partner) {
    partner = await must("partner", admin.from("organizations").insert({ kind: "partner", name: "Demo Couriers Ghana", business_type: "Courier", country_code: "GH", address: "Demo address, Accra", status: "submitted", submitted_at: new Date().toISOString(), created_by: id("partner") }).select("id").single());
    await must("partner admin", admin.from("organization_members").insert({ organization_id: partner.id, user_id: id("partner"), role: "partner_admin" }));
    await must("approve partner", admin.from("organizations").update({ status: "approved", reviewed_by: id("super-admin"), reviewed_at: new Date().toISOString() }).eq("id", partner.id));
  }

  // Approved rider (approval grants the rider role through a trigger).
  const { data: riderApp } = await admin.from("rider_applications").select("id,status").eq("user_id", id("rider")).maybeSingle();
  if (!riderApp) {
    await must("rider application", admin.from("rider_applications").insert({ user_id: id("rider"), status: "submitted", vehicle_type: "motorcycle", plate_number: "DEMO-001", service_city_id: "calabar", current_step: "review" }));
  }
  if (riderApp?.status !== "approved")
    await must("approve rider", admin.from("rider_applications").update({ status: "approved", reviewed_by: id("super-admin"), reviewed_at: new Date().toISOString() }).eq("user_id", id("rider")));

  // Shipments: three for the customer, two for the business.
  const { count } = await admin.from("shipments").select("id", { count: "exact", head: true }).eq("sender_user_id", id("customer"));
  const shipments = [];
  if (!count) {
    const plans = [
      { sender: "customer", org: null, from: "calabar", to: "lagos", item: "Documents" },
      { sender: "customer", org: null, from: "calabar", to: "abuja", item: "Phone accessories" },
      { sender: "customer", org: null, from: "calabar", to: "port-harcourt", item: "Clothing" },
      { sender: "merchant", org: biz.id, from: "lagos", to: "calabar", item: "Skincare products" },
      { sender: "merchant", org: biz.id, from: "lagos", to: "abuja", item: "Books" },
    ];
    for (const plan of plans) {
      const s = await must(
        "shipment",
        admin.from("shipments").insert({
          tracking_id: trackingId(), sender_user_id: id(plan.sender), organization_id: plan.org,
          origin_city_id: plan.from, destination_city_id: plan.to, receiver_name: "Demo Receiver", receiver_phone: "+2348000000099",
          pickup_address: { line1: "Demo pickup address", city: plan.from }, delivery_address: { line1: "Demo delivery address", city: plan.to },
          paid_amount_minor: 500000, paid_currency: "NGN", channel: plan.org ? "bulk" : "web",
        }).select("id,tracking_id").single(),
      );
      const parcel = await must("parcel", admin.from("shipment_parcels").insert({ shipment_id: s.id, quantity: 1, actual_grams: 1500, length_mm: 300, width_mm: 200, height_mm: 150 }).select("id").single());
      await must("item", admin.from("shipment_items").insert({ parcel_id: parcel.id, description: plan.item, category: "general", quantity: 1, declared_value_minor: 2500000 }));
      shipments.push(s);
    }
  }

  // Move the first shipment along as the operations user, through the same RPC staff use.
  if (shipments[0]) {
    const ops = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: signInError } = await ops.auth.signInWithPassword({ email: users.ops.email, password });
    if (!signInError) {
      for (const status of ["collected", "at_origin_hub", "in_transit"]) {
        const { error } = await ops.rpc("append_tracking_event", { p_shipment_id: shipments[0].id, p_status: status, p_city: "Calabar", p_country_code: "NG", p_note: "Demo event" });
        if (error) {
          console.warn(`  (tracking demo stopped at ${status}: ${error.message}; scan it by hand in /admin/hub)`);
          break;
        }
      }
    }
  }

  if (shipments[1]) {
    await admin.from("claims").insert({ shipment_id: shipments[1].id, claimant_user_id: id("customer"), kind: "delayed", description: "Demo claim: the parcel is later than the quoted transit time.", claimed_amount_minor: 200000, currency: "NGN" });
    await admin.from("support_tickets").insert({ customer_user_id: id("customer"), shipment_id: shipments[1].id, subject: "Demo: when will my parcel arrive?", description: "This is a demo support ticket for the staging walkthrough.", category: "tracking" });
  }

  const { count: bsCount } = await admin.from("buy_ship_requests").select("id", { count: "exact", head: true }).eq("user_id", id("customer"));
  if (!bsCount) {
    const r = await must("buy & ship", admin.from("buy_ship_requests").insert({ user_id: id("customer"), destination_city_id: "lagos", currency: "NGN", delivery_address: { line1: "Demo delivery address", city: "lagos" }, customer_note: "Demo request" }).select("id").single());
    await admin.from("buy_ship_items").insert({ request_id: r.id, product_url: "https://store.example.com/item/demo", description: "Demo wireless headphones", quantity: 1, unit_price_minor: 4999, price_currency: "USD", position: 0 });
    await admin.from("buy_ship_events").insert({ request_id: r.id, status: "requested", note: "Demo request" });
  }

  console.log("\nDemo accounts (password for all):", password);
  for (const p of PEOPLE) console.log(`  ${p.key.padEnd(12)} ${users[p.key].email}`);
  console.log("\nStaff accounts must set up two-factor sign-in on first visit to /admin.");
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
