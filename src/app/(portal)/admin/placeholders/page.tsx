import { ListChecks } from "lucide-react";
import { PlaceholderGuide, type ListRow, type TokenRow } from "@/components/admin/placeholders/placeholder-guide";
import registry from "@/content/placeholder-registry.json";
import { CMS_COLLECTIONS } from "@/lib/cms/collections";
import { CMS_SEEDS } from "@/lib/cms/seeds";
import { ROUTES } from "@/lib/network/seed";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Placeholders to replace" };

const NOTES: Record<string, string> = {
  "hero-slides": "Upload JMS's own photos to replace the stand-in ones.",
  testimonials: "Real reviews, approved with the customer's permission.",
  stats: "A figure shows on the site once you confirm it. Parcels delivered also adds every delivery completed on the platform.",
  "partner-logos": "Logos appear grey and turn full colour on hover.",
  careers: "Real openings replace the sample roles.",
  milestones: "Company history on the About page.",
  team: "Leadership on the About page.",
  blog: "Article cards and publishing.",
};

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const live = session.kind === "user" && adminConfigured();
  let values: Record<string, string> = {};
  const lists: ListRow[] = [];
  const collections = CMS_COLLECTIONS.filter((c) => c.group === "content" && c.table !== "faqs");

  if (live) {
    const db = adminDb();
    const { data } = await db.from("placeholder_values").select("token,value");
    values = Object.fromEntries((data ?? []).map((r) => [r.token, r.value]));
    for (const c of collections) {
      const [{ count: total }, { count: outstanding }] = await Promise.all([
        db.from(c.table).select("*", { count: "exact", head: true }),
        db.from(c.table).select("*", { count: "exact", head: true }).eq("placeholder", true),
      ]);
      const seed = (CMS_SEEDS[c.table] ?? []) as { placeholder?: boolean }[];
      const empty = !total;
      lists.push({ key: c.key, label: c.label, href: `/admin/cms/${c.key}`,
        total: empty ? seed.length : total ?? 0,
        outstanding: empty ? seed.filter((s) => s.placeholder).length : outstanding ?? 0,
        note: empty ? "Showing launch content. Open it and import to start editing." : NOTES[c.key] ?? "" });
    }
    const [{ data: routes }, { data: rates }] = await Promise.all([
      db.from("routes").select("id").eq("is_active", true),
      db.from("rate_cards").select("route_id").eq("is_published", true).eq("placeholder", false),
    ]);
    const priced = new Set((rates ?? []).map((r) => r.route_id));
    lists.push({ key: "routes", label: "Transit times and rates", href: "/admin/routes",
      total: routes?.length ?? 0, outstanding: (routes ?? []).filter((r) => !priced.has(r.id)).length,
      note: "A route can be quoted and booked online once its rate card is published." });
  } else {
    for (const c of collections) {
      const seed = (CMS_SEEDS[c.table] ?? []) as { placeholder?: boolean }[];
      lists.push({ key: c.key, label: c.label, href: `/admin/cms/${c.key}`, total: seed.length,
        outstanding: seed.filter((s) => s.placeholder).length, note: NOTES[c.key] ?? "" });
    }
    lists.push({ key: "routes", label: "Transit times and rates", href: "/admin/routes", total: ROUTES.length,
      outstanding: ROUTES.filter((r) => r.placeholder).length, note: "Published rate cards replace the placeholder transit times and prices." });
  }

  const tokens: TokenRow[] = registry.map((r) => ({ ...r, value: values[r.token] ?? null }));
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-navy-900 p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-gold-400"><ListChecks className="size-6" /></span>
        <h2 className="font-display text-3xl font-bold">Placeholders to replace</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">Everything on the public site that is still waiting for real JMS information, in one checklist. Fill each one in and the site updates; the placeholder tag disappears by itself.</p>
      </header>
      <PlaceholderGuide tokens={tokens} lists={lists} canEdit={live} />
    </div>
  );
}
