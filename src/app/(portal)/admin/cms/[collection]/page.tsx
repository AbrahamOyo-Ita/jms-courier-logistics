import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { NotReady } from "@/components/admin/cms/not-ready";
import { CollectionEditor } from "@/components/admin/cms/collection-editor";
import { cmsCollection } from "@/lib/cms/collections";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { collectionRows, launchRows } from "@/server/content/admin-rows";

export default async function Page({ params }: { params: Promise<{ collection: string }> }) {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const c = cmsCollection((await params).collection);
  if (!c || c.group !== "content") notFound();
  if (c.key === "careers") redirect("/admin/careers");
  const live = session.kind === "user" && adminConfigured();
  return (
    <>
      <Link
        href="/admin/cms/lists"
        className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"
      >
        <ArrowLeft className="size-4" />
        All lists
      </Link>
      <div>
        <h3 className="font-display text-2xl font-bold tracking-[-0.02em]">{c.label}</h3>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{c.description}</p>
      </div>
      {!live && <NotReady signedIn={session.kind === "user"} />}
      <CollectionEditor c={c} rows={live ? await collectionRows(c) : launchRows(c)} hasSeed preview={!live} />
    </>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }) {
  return { title: cmsCollection((await params).collection)?.label ?? "Content" };
}
