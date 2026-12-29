import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { siteUrl } from "@/lib/config/brand";
import { breadcrumbJsonLd, type Crumb } from "@/lib/seo/json-ld";
import { highlightPhrases } from "@/components/ui/section-heading";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";

export type HeroAction = { href: string; label: string; variant?: "white" | "gold" | "glass" };

/**
 * Inner-page hero (Phase 1B). Full-bleed photo like the home hero (the client preferred
 * no white frame), with breadcrumb, eyebrow, title, subtitle and up to two CTAs. Also
 * emits the page's BreadcrumbList JSON-LD. `children` renders below the CTAs (for
 * example the tracking input or the help-centre search).
 */
export function PageHero({
  crumbs,
  eyebrow,
  title,
  highlight,
  description,
  image,
  actions = [],
  size = "tall",
  children,
}: {
  /** Trail after Home; the last crumb is the current page. */
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  highlight?: readonly string[];
  description?: React.ReactNode;
  image: { src: string; alt: string };
  actions?: HeroAction[];
  size?: "tall" | "compact";
  children?: React.ReactNode;
}) {
  const parts = highlightPhrases(title, highlight);
  return (
    <section
      aria-labelledby="page-title"
      className={cn(
        "relative isolate flex w-full overflow-hidden bg-navy-900 text-white",
        size === "tall" ? "min-h-[min(88svh,860px)]" : "min-h-[min(62svh,600px)]",
      )}
    >
      <JsonLd data={breadcrumbJsonLd(siteUrl(), crumbs)} />
      <Image src={image.src} alt={image.alt} fill priority quality={72} sizes="100vw" className="-z-20 object-cover" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,18,46,0.72)_0%,rgba(6,18,46,0.35)_40%,rgba(6,18,46,0.9)_100%)]"
      />
      <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-end gap-6 px-5 pt-32 pb-12 md:px-10 md:pt-40 md:pb-16">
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
        <Eyebrow tone="dark" className="bg-navy-950/30 backdrop-blur-sm">
          {eyebrow}
        </Eyebrow>
        <h1 id="page-title" className="max-w-[20ch] pb-[0.1em] text-display font-extrabold text-balance md:text-hero">
          {parts.map((p, i) =>
            p.highlighted ? (
              <span key={i} className="text-gold-400">
                {p.text}
              </span>
            ) : (
              <React.Fragment key={i}>{p.text}</React.Fragment>
            ),
          )}
        </h1>
        {description ? <div className="max-w-2xl text-lg leading-relaxed text-white/85">{description}</div> : null}
        {actions.length ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {actions.slice(0, 2).map((a, i) => (
              <Button
                key={a.href}
                asChild
                size="lg"
                variant={a.variant ?? (i === 0 ? "white" : "glass")}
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
