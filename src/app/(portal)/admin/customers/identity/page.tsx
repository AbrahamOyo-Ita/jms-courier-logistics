import Link from "next/link";
import { BadgeCheck } from "lucide-react";

import { IdentityDecision } from "@/components/admin/identity-review";
import { BizPage, Panel } from "@/components/biz/biz-shell";
import { KYC_BUCKET } from "@/lib/applications/kyc";
import { ID_TYPES } from "@/lib/customs/compliance";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Identity checks" };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await requireStaffPage(["super_admin", "country_admin", "support_agent"]);
  const view = (await searchParams).view === "decided" ? "decided" : "pending";
  const live = session.kind === "user" && adminConfigured();
  const db = live ? adminDb() : null;
  const rows = db
    ? ((
        await (view === "pending"
          ? db.from("sender_kyc").select("*").eq("status", "pending").order("submitted_at").limit(100)
          : db.from("sender_kyc").select("*").neq("status", "pending").order("reviewed_at", { ascending: false }).limit(100))
      ).data ?? [])
    : [];
  const withUrls = await Promise.all(
    rows.map(async (r) => {
      const sign = async (p: string | null) => (p && db ? ((await db.storage.from(KYC_BUCKET).createSignedUrl(p, 600)).data?.signedUrl ?? null) : null);
      const [doc, selfie, user] = await Promise.all([sign(r.document_path), sign(r.selfie_path), db!.auth.admin.getUserById(r.user_id)]);
      return { ...r, doc, selfie, email: user.data.user?.email ?? "" };
    }),
  );
  return (
    <BizPage icon={BadgeCheck} eyebrow="Customers" title="Identity checks" description="Personal senders shipping abroad above the declared-value threshold. Compare the name and date of birth with the ID, and the selfie with the ID photo.">
      <nav className="flex gap-2" aria-label="View">
        {(["pending", "decided"] as const).map((v) => (
          <Link key={v} href={v === "pending" ? "/admin/customers/identity" : "/admin/customers/identity?view=decided"} aria-current={view === v ? "page" : undefined} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${view === v ? "border-blue-700 bg-blue-700 text-white" : "bg-card"}`}>
            {v === "pending" ? "Waiting for review" : "Decided"}
          </Link>
        ))}
      </nav>
      {withUrls.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {withUrls.map((r) => (
            <Panel key={r.user_id} title={r.full_name} description={`${r.email} · submitted ${new Date(r.submitted_at).toLocaleString("en-GB")}`}>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-muted-foreground">Date of birth</dt><dd>{r.date_of_birth}</dd></div>
                <div><dt className="text-muted-foreground">ID</dt><dd>{ID_TYPES.find((t) => t.value === r.id_type)?.label} ···{r.id_number_last4}</dd></div>
              </dl>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {[
                  { label: "ID document", url: r.doc, image: Boolean(r.doc) && !String(r.document_path).endsWith(".pdf") },
                  { label: "Selfie", url: r.selfie, image: Boolean(r.selfie) },
                ].map(({ label, url, image }) => (
                  <a key={label} href={url ?? "#"} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border text-xs">
                    {image ? (
                      // Short-lived signed URL to a private file: next/image can't optimise it.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url!} alt={label} className="aspect-[4/3] w-full object-cover" />
                    ) : (
                      <span className="grid aspect-[4/3] place-items-center text-muted-foreground">{url ? `${label} (PDF)` : `No ${label.toLowerCase()}`}</span>
                    )}
                  </a>
                ))}
              </div>
              <div className="mt-4 border-t pt-4">
                {r.status === "pending" ? <IdentityDecision userId={r.user_id} /> : <p className="text-sm"><strong className="capitalize">{r.status}</strong>{r.review_note ? `: ${r.review_note}` : ""}</p>}
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <Panel><p className="text-sm text-muted-foreground">{view === "pending" ? "No identity checks waiting." : "No decisions yet."}</p></Panel>
      )}
    </BizPage>
  );
}
