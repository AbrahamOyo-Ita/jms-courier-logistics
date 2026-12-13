import { Suspense } from "react";

import { socialLinks } from "@/lib/marketing/site-map";
import { SiteFooter } from "@/components/marketing/layout/site-footer";
import { SiteHeader } from "@/components/marketing/layout/site-header";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-slate-50">
      <SiteHeader socials={socialLinks()} />
      <div className="flex-1">{children}</div>
      <Suspense>
        <SiteFooter />
      </Suspense>
    </div>
  );
}
