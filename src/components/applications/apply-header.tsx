import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Eyebrow } from "@/components/ui/eyebrow";

/**
 * Compact navy header for the application pages. The site header sits over it in its
 * light-on-dark tone, like the marketing heroes, but the form starts above the fold.
 */
export function ApplyHeader({
  crumbs,
  eyebrow,
  title,
  description,
  aside,
}: {
  crumbs: { name: string; href: string }[];
  eyebrow: string;
  title: string;
  description: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section aria-labelledby="page-title" className="relative isolate overflow-hidden bg-navy-900 text-white">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_85%_0%,rgba(46,99,230,0.35),transparent_60%),radial-gradient(40%_60%_at_0%_100%,rgba(242,169,0,0.14),transparent_60%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 [background-image:linear-gradient(rgba(255,255,255,0.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.8)_1px,transparent_1px)] [background-size:48px_48px] opacity-[0.07]"
      />
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 pt-28 pb-10 md:flex-row md:items-end md:justify-between md:px-8 md:pt-36 md:pb-14">
        <div className="flex max-w-2xl flex-col gap-4">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-sm text-white/75">
              {[{ name: "Home", href: "/" }, ...crumbs].map((c, i, all) => (
                <li key={c.href} className="flex items-center gap-1.5">
                  {i === all.length - 1 ? (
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
              ))}
            </ol>
          </nav>
          <Eyebrow tone="gold">{eyebrow}</Eyebrow>
          <h1 id="page-title" className="text-display font-extrabold text-balance">
            {title}
          </h1>
          <div className="text-base text-white/80 md:text-lg">{description}</div>
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
    </section>
  );
}
