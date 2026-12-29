import { Building2, BadgeCheck } from "lucide-react";
import { getPartnerOrganization } from "@/server/phase6/partner";
import { userDb } from "@/server/db";

export default async function Page() {
  const org = await getPartnerOrganization();
  let application: {
    payout_bank_name: string | null;
    payout_account_name: string | null;
    payout_verified_at: string | null;
    service_areas: string[];
  } | null = null;
  if (org) {
    const { data } = await (
      await userDb()
    )
      .from("partner_applications")
      .select("payout_bank_name,payout_account_name,payout_verified_at,service_areas")
      .eq("organization_id", org.id)
      .maybeSingle();
    application = data;
  }
  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-10">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <Building2 className="size-6" />
        </span>
        <h2 className="font-display text-3xl font-bold">Company account</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">Verified details for {org?.name ?? "your company"}.</p>
      </header>
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">Organization</h3>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Name</dt>
            <dd className="mt-1 font-semibold">{org?.name ?? "Unavailable"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Registration</dt>
            <dd className="mt-1 font-semibold">{org?.registration_number ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Country</dt>
            <dd className="mt-1 font-semibold">{org?.country_code ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Address</dt>
            <dd className="mt-1 font-semibold">{org?.address ?? "Not recorded"}</dd>
          </div>
        </dl>
      </section>
      <section className="rounded-[24px] border bg-card p-5">
        <BadgeCheck className="size-5 text-blue-700 dark:text-highlight" />
        <h3 className="mt-3 font-display text-lg font-bold">Payout verification</h3>
        <p className="mt-2 text-sm">
          {application?.payout_verified_at
            ? `${application.payout_bank_name ?? "Verified bank"} · ${application.payout_account_name ?? "Account on file"}`
            : "Bank account awaiting verification"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Account numbers are hidden in this portal.</p>
      </section>
    </div>
  );
}
