import { Users } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { CITIES } from "@/lib/network/seed";
import { getOffices } from "@/server/network/repository";

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin", "support_agent", "finance_officer"]);
  const scope = await getAdminScope();
  let customers: { id: string; full_name: string; country_code: string | null; city: string | null; account_type: string; created_at: string }[] = [];
  if (session.kind === "user" && scope.available && scope.originCities?.length !== 0) {
    let q = adminDb().from("profiles").select("id,full_name,country_code,city,account_type,created_at").order("created_at", { ascending: false }).limit(200);
    if (scope.originCities) {
      const countries = [...new Set(CITIES.filter(c => scope.originCities!.includes(c.id)).map(c => c.countryCode))];
      q = q.in("country_code", countries);
    }
    const { data, error } = await q;
    if (error) throw new Error("Unable to load customer directory.");
    customers = data ?? [];
    const offices = scope.label === "Assigned office" ? (await getOffices()).filter(o => scope.originCities?.includes(o.cityId)) : [];
    if (offices.length) {
      const names = new Set(offices.map(o => CITIES.find(c => c.id === o.cityId)?.name.toLowerCase()));
      customers = customers.filter(c => c.city && names.has(c.city.toLowerCase()));
    }
  }
  return <div className="mx-auto max-w-5xl space-y-6"><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><Users className="size-6"/></span><h2 className="font-display text-3xl font-bold">Customers</h2><p className="mt-2 text-sm text-[#c2d0ed]">Newest profiles in your assigned scope.</p></header><div className="rounded-[24px] border bg-card p-5 shadow-sm"><h3 className="font-display text-lg font-bold">Customer directory</h3><p className="mt-1 text-xs text-muted-foreground">Showing up to 200 recent profiles. KYC decisions and credit limits require their dedicated approval and ledger records.</p><div className="mt-5 divide-y">{customers.map(c => <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span><strong>{c.full_name || "Unnamed customer"}</strong><span className="ml-2 text-xs text-muted-foreground">{c.account_type}</span></span><span className="text-xs text-muted-foreground">{[c.city,c.country_code].filter(Boolean).join(", ") || "Location not set"}</span></div>)}{customers.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No profiles in this scope yet.</p>}</div></div></div>;
}
