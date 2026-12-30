import { Suspense } from "react";

import "@/app/marketing.css";

import { socialLinks } from "@/lib/marketing/site-map";
import { SiteFooter } from "@/components/marketing/layout/site-footer";
import { SiteHeader } from "@/components/marketing/layout/site-header";
import { PlaceholderValuesProvider } from "@/components/marketing/placeholder-values";
import { getPlaceholderValues } from "@/server/content/repository";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const values = await getPlaceholderValues();
  return (
    <PlaceholderValuesProvider values={values}>
      <div className="flex min-h-svh flex-col bg-slate-50">
        <SiteHeader socials={socialLinks()} />
        <div className="flex-1">{children}</div>
        <Suspense>
          <SiteFooter />
        </Suspense>
      </div>
    </PlaceholderValuesProvider>
  );
}
