import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

import { NotReady } from "@/components/admin/cms/not-ready";
import { countTexts, GROUPS, textPages } from "@/lib/cms/page-catalog";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { savedTexts } from "@/server/content/admin-texts";

export const metadata = { title: "Website content" };

type Hit = { key: string; page: string; section: string; sectionId: string; text: string; original: string };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const saved = await savedTexts();
  const pages = textPages();
  const changed = new Map<string, number>();
  const now = new Map<string, string>();
  for (const s of saved ?? []) {
    changed.set(s.page, (changed.get(s.page) ?? 0) + 1);
    now.set(`${s.page}\n${s.original}`, s.value);
  }

  const hits: Hit[] = [];
  if (q.length > 1) {
    const needle = q.toLowerCase();
    for (const p of pages)
      for (const s of p.sections)
        for (const i of s.items) {
          const text = now.get(`${p.key}\n${i.text}`) ?? i.text;
          if (i.kind !== "image" && text.toLowerCase().includes(needle))
            hits.push({ key: p.key, page: p.label, section: s.title, sectionId: s.id, text, original: i.text });
        }
  }

  return (
    <>
      {!saved && <NotReady signedIn={session.kind === "user"} />}
      <form action="/admin/cms" className="flex gap-2" role="search">
        <label className="relative flex-1">
          <span className="sr-only">Find wording anywhere on the site</span>
          <Search aria-hidden className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Find a sentence anywhere on the site"
            className="h-13 w-full rounded-2xl border bg-card pr-4 pl-12 text-base outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30"
          />
        </label>
        <button className="h-13 rounded-2xl bg-blue-700 px-6 text-sm font-bold text-white">Find</button>
      </form>

      {q.length > 1 ? (
        <section aria-label="Results" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {hits.length === 0
              ? `Nothing on the site says “${q}”. Try fewer words.`
              : `${hits.length > 60 ? "First 60 of " : ""}${hits.length} ${hits.length === 1 ? "place says" : "places say"} “${q}”.`}{" "}
            <Link href="/admin/cms" className="font-semibold text-blue-700 dark:text-highlight">
              Back to all pages
            </Link>
          </p>
          <ul className="overflow-hidden rounded-[24px] border bg-card">
            {hits.slice(0, 60).map((h, n) => (
              <li key={n} className="border-b last:border-b-0">
                <Link
                  href={`/admin/cms/pages/${h.key}?find=${encodeURIComponent(h.text.trim().slice(0, 80))}`}
                  className="block px-5 py-4 transition-colors hover:bg-muted"
                >
                  <span className="text-xs font-semibold text-blue-700 dark:text-highlight">
                    {h.page}, {h.section}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-sm">{h.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        GROUPS.map((g) => (
          <section key={g} aria-labelledby={`g-${g}`} className="space-y-3">
            <h3 id={`g-${g}`} className="font-display text-lg font-bold">
              {g}
            </h3>
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {pages
                .filter((p) => p.group === g)
                .map((p) => (
                  <li key={p.key}>
                    <Link
                      href={`/admin/cms/pages/${p.key}`}
                      className="group flex h-full items-center gap-3 rounded-2xl border bg-card px-5 py-4 transition-colors hover:border-blue-500/50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{p.label}</span>
                        <span className="block text-xs text-muted-foreground">
                          {countTexts(p)} texts and photos
                          {changed.get(p.key) ? `, ${changed.get(p.key)} changed` : ""}
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden
                        className="size-4 shrink-0 text-blue-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none dark:text-highlight"
                      />
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
