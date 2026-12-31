import { NotReady } from "@/components/admin/cms/not-ready";
import { CollectionEditor } from "@/components/admin/cms/collection-editor";
import { cmsCollection } from "@/lib/cms/collections";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { collectionRows } from "@/server/content/admin-rows";

export const metadata = { title: "Careers" };

/** What JMS is hiring for. The page's own wording is under Website content, Careers. */
export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const c = cmsCollection("careers")!;
  const live = session.kind === "user" && adminConfigured();
  // The samples that shaped the page are not jobs: staff start from an empty list.
  const rows = live ? (await collectionRows(c)).filter((r) => !r.placeholder) : [];
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-navy-900 p-6 text-white sm:p-7">
        <h2 className="font-display text-3xl font-bold tracking-[-0.02em]">Careers</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">
          Add a job, check it, then switch it on. It appears on the careers page and in Google&apos;s job search, and
          leaves by itself after its closing date.
        </p>
      </header>
      {!live && <NotReady signedIn={session.kind === "user"} />}
      <CollectionEditor c={c} rows={rows} hasSeed={false} preview={!live} />
    </div>
  );
}
