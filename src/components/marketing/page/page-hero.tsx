import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { siteUrl } from "@/lib/config/brand";
import { photoPreview } from "@/lib/marketing/photo-preview";
import { breadcrumbJsonLd, type Crumb } from "@/lib/seo/json-ld";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { HorizonGround } from "@/components/marketing/horizon/arc";

export type HeroAction = { href: string; label: string; variant?: "white" | "gold" | "glass" };

/**
 * Inner-page hero: one photograph, edge to edge. On large screens the headline stands on
 * it and the next section curves up into it; on phones and tablets the photo sits above
 * the text and ends on the horizon itself.
 * Emits the page's BreadcrumbList JSON-LD. `children` renders below the actions (the
 * tracking input, the help-centre search).
 */
export function PageHero({
  crumbs,
  title,
  description,
  image,
  actions = [],
  size = "tall",
  children,
}: {
  /** Trail after Home; the last crumb is the current page. */
  crumbs: Crumb[];
  title: string;
  description?: React.ReactNode;
  image: { src: string; alt: string };
  actions?: HeroAction[];
  size?: "tall" | "compact";
  children?: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="page-title"
      className={cn(
        "relative isolate flex w-full flex-col bg-navy-950 text-white",
        size === "tall" ? "lg:min-h-[min(92svh,860px)]" : "lg:min-h-[min(68svh,620px)]",
      )}
    >
      <JsonLd data={breadcrumbJsonLd(siteUrl(), crumbs)} />
      <div
        className={cn(
          "relative -z-10 overflow-hidden lg:absolute lg:inset-0 lg:h-auto",
          size === "tall" ? "h-[max(300px,44svh)]" : "h-[max(260px,34svh)]",
        )}
      >
        <Image
          src={image.src}
          alt={image.alt}
          fill
          priority
          sizes="100vw"
          quality={72}
          {...photoPreview(image.src)}
          className="photo-drift object-cover"
        />
        {/* Behind the header, then behind the text. */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-navy-950/70 to-transparent" />
        <div
          aria-hidden
          className="absolute inset-0 hidden bg-[linear-gradient(80deg,rgba(6,18,46,0.95)_0%,rgba(6,18,46,0.82)_50%,rgba(6,18,46,0)_86%)] lg:block"
        />
        <HorizonGround className="lg:hidden" />
      </div>
      <div className="mx-auto flex w-full max-w-[1560px] flex-1 flex-col justify-end gap-6 px-5 pt-8 pb-24 md:px-10 md:pb-32 lg:px-14 lg:pt-40 lg:pb-36">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-white/75">
            {[{ name: "Home", href: "/" }, ...crumbs].map((c, i, all) => {
              const last = i === all.length - 1;
              return (
                <li key={c.href} className="flex items-center gap-1.5">
                  {last ? (
                    <span aria-current="page" className="font-medium text-white">
                      {c.name}
                    </span>
                  ) : (
                    <>
                      <Link
                        href={c.href}
                        className="rounded-sm hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                      >
                        {c.name}
                      </Link>
                      <ChevronRight aria-hidden className="size-3.5" />
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
        <h1
          id="page-title"
          className="max-w-[30ch] pb-[0.06em] text-hero leading-[1] font-extrabold tracking-[-0.035em] text-balance lg:text-[clamp(2.75rem,4.4vw,4.5rem)]"
        >
          {title}
        </h1>
        {description ? <div className="max-w-[78ch] text-lg leading-relaxed text-white/85">{description}</div> : null}
        {actions.length ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {actions.slice(0, 2).map((a, i) => (
              <Button
                key={a.href}
                asChild
                size="lg"
                variant={a.variant ?? (i === 0 ? "gold" : "glass")}
                arrow={i === 0}
              >
                <Link href={a.href}>{a.label}</Link>
              </Button>
            ))}
          </div>
        ) : null}
        {children}
      </div>
    </section>
  );
}
