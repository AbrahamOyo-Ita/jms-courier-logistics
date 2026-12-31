import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";

import { NotReady } from "@/components/admin/cms/not-ready";
import { SearchForm } from "@/components/admin/cms/setting-form";
import { textPages } from "@/lib/cms/page-catalog";
import { searchIssues } from "@/lib/cms/search-check";
import { DEFAULT_SEARCH } from "@/lib/cms/settings";
import { siteUrl } from "@/lib/config/brand";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { savedSetting, savedTexts } from "@/server/content/admin-texts";

export const metadata = { title: "Google search" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const [saved, texts] = await Promise.all([savedSetting("search"), savedTexts()]);
  const pages = textPages();
  const issues = searchIssues(pages, texts ?? []);
  const map = `${siteUrl()}/sitemap.xml`;
  return (
    <>
      {saved === null && <NotReady signedIn={session.kind === "user"} />}

      <section className="space-y-3" aria-labelledby="own">
        <h3 id="own" className="font-display text-lg font-bold">
          Prove to Google that the site is yours
        </h3>
        <ol className="grid gap-3 text-sm sm:grid-cols-3">
          {[
            <>
              Open <Out href="https://search.google.com/search-console">Google Search Console</Out> with the JMS Google
              account, add {siteUrl()} as a URL prefix and choose “HTML tag”.
            </>,
            <>Paste the tag below and publish. Then press Verify in Search Console.</>,
            <>
              In Search Console, open Sitemaps and submit <Out href={map}>sitemap.xml</Out>. Google then finds every
              page, and new ones by itself.
            </>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-card p-5 ring-1 ring-border">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white">
                {i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
        <SearchForm value={saved ?? DEFAULT_SEARCH} canSave={saved !== null && session.kind === "user"} />
      </section>

      <section className="rounded-[24px] bg-navy-900 p-6 text-white sm:p-7" aria-labelledby="profile">
        <h3 id="profile" className="font-display text-lg font-bold">
          Show JMS on Google Maps
        </h3>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/80">
          A Google Business Profile puts JMS on the map with its phone number, opening hours, photos and reviews. Create
          it at <Out href="https://business.google.com/create">business.google.com</Out>, choose “Courier service”, and
          use exactly the name, address and phone number shown on the contact page. Google confirms the address before
          it shows.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="results">
        <h3 id="results" className="font-display text-lg font-bold">
          Titles and descriptions to improve
        </h3>
        {issues.length ? (
          <ul className="overflow-hidden rounded-[24px] border bg-card">
            {issues.map((r) => (
              <li key={r.key} className="border-b last:border-b-0">
                <Link
                  href={`/admin/cms/pages/${r.key}#s-google`}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.label}</span>
                    <span className="block truncate text-sm text-muted-foreground">{r.title}</span>
                    <span className="mt-1 block text-xs text-amber-800 dark:text-gold-400">{r.issues.join(". ")}.</span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-blue-700 dark:text-highlight" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-3 rounded-[24px] border bg-card p-6 text-sm">
            <Check aria-hidden className="size-5 text-green-700 dark:text-green-400" />
            Every page has its own title and description, at a length Google shows in full.
          </p>
        )}
      </section>
    </>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-0.5 font-semibold underline underline-offset-4"
    >
      {children}
      <ArrowUpRight aria-hidden className="size-3.5" />
    </a>
  );
}
