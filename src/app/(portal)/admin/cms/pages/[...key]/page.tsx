import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { NotReady } from "@/components/admin/cms/not-ready";
import { PageTextEditor } from "@/components/admin/cms/page-text-editor";
import { textPage } from "@/lib/cms/page-catalog";
import { siteUrl } from "@/lib/config/brand";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { savedTexts } from "@/server/content/admin-texts";

type Props = { params: Promise<{ key: string[] }>; searchParams: Promise<{ find?: string }> };
const find = async (params: Props["params"]) => textPage((await params).key.map(decodeURIComponent).join("/"));

export async function generateMetadata({ params }: Props) {
  return { title: (await find(params))?.label ?? "Website content" };
}

export default async function Page({ params, searchParams }: Props) {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const page = await find(params);
  if (!page) notFound();
  const saved = await savedTexts(page.key);
  return (
    <>
      <Link
        href="/admin/cms"
        className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"
      >
        <ArrowLeft className="size-4" />
        All pages
      </Link>
      {!saved && <NotReady signedIn={session.kind === "user"} />}
      <PageTextEditor
        key={page.key}
        page={page}
        saved={Object.fromEntries((saved ?? []).map((s) => [s.original, s.value]))}
        canSave={Boolean(saved) && session.kind === "user"}
        site={siteUrl()}
        find={(await searchParams).find ?? ""}
      />
    </>
  );
}
