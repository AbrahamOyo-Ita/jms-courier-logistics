import { Suspense } from "react";
import type { Metadata } from "next";

import "@/app/marketing.css";

import { SiteFooter } from "@/components/marketing/layout/site-footer";
import { SiteHeader } from "@/components/marketing/layout/site-header";
import { PlaceholderValuesProvider } from "@/components/marketing/placeholder-values";
import { Words } from "@/components/marketing/words";
import { SHARED_PAGE } from "@/lib/cms/page-keys";
import { browserWords, editedTree } from "@/server/content/page-text";
import { getPlaceholderValues } from "@/server/content/repository";
import { getSearchSettings, getSocialLinks } from "@/server/content/settings";

/** Proof of ownership for Google Search Console and Bing Webmaster Tools, pasted in at /admin/cms/search. */
export async function generateMetadata(): Promise<Metadata> {
  const { google, bing } = await getSearchSettings();
  return {
    verification: {
      ...(google ? { google } : {}),
      ...(bing ? { other: { "msvalidate.01": bing } } : {}),
    },
  };
}

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const [values, socials, words, footer] = await Promise.all([
    getPlaceholderValues(),
    getSocialLinks(),
    browserWords(SHARED_PAGE),
    editedTree(SHARED_PAGE, <SiteFooter />),
  ]);
  return (
    <PlaceholderValuesProvider values={values}>
      <Words words={words}>
        <div className="flex min-h-svh flex-col bg-slate-50">
          <SiteHeader socials={socials} />
          <div className="flex-1">{children}</div>
          <Suspense>{footer}</Suspense>
        </div>
      </Words>
    </PlaceholderValuesProvider>
  );
}
