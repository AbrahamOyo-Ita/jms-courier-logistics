import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { CollectionEditor, type CmsRow } from "@/components/admin/cms/collection-editor";
import { cmsCollection } from "@/lib/cms/collections";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export default async function Page({ params }: { params: Promise<{ collection: string }> }) {
  const session = await requireStaffPage(["super_admin"]);
  const c = cmsCollection((await params).collection);
  if (!c || c.group !== "settings") notFound();
  const live = session.kind === "user" && adminConfigured();
  let rows: CmsRow[] = [];
  if (live) {
    let q = adminDb().from(c.table).select("*");
    q = c.orderField ? q.order("sort_order").order(c.idField) : q.order(c.idField === "slug" && c.table === "blog_posts" ? "published_at" : c.idField, { ascending: false });
    const { data, error } = await q.limit(500);
    if (error) throw new Error(`Unable to load ${c.label.toLowerCase()}.`);
    rows = data ?? [];
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <Link href="/admin/settings" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"><ArrowLeft className="size-4" />Settings</Link>
      <header className="rounded-[28px] bg-navy-900 p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-gold-400"><FileText className="size-6" /></span>
        <h2 className="font-display text-3xl font-bold">{c.label}</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-100/80">{c.description}</p>
      </header>
      <CollectionEditor c={c} rows={rows} hasSeed={c.table !== "insurance_options"} preview={!live} />
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }) {
  return { title: cmsCollection((await params).collection)?.label ?? "Content" };
}
