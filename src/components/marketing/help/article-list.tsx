import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";

import { cn } from "@/lib/utils";
import { readingMinutes } from "@/lib/content/prose";
import { articleHref } from "@/lib/help/articles";
import type { HelpArticle } from "@/lib/help/types";
import { helpCategoryName } from "@/content/help";

/** Grid of help-article cards; the whole card is the link. */
export function ArticleList({
  articles,
  showCategory = true,
  columns = 3,
}: {
  articles: HelpArticle[];
  showCategory?: boolean;
  columns?: 2 | 3;
}) {
  return (
    <ul className={cn("grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2", columns === 3 && "xl:grid-cols-3")}>
      {articles.map((a) => (
        <li
          key={a.slug}
          className="group relative flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6 transition-shadow hover:border-blue-500/30 hover:shadow-soft"
        >
          {showCategory ? (
            <p className="text-xs font-semibold tracking-[0.12em] text-blue-700 uppercase">
              {helpCategoryName(a.category)}
            </p>
          ) : null}
          <h3 className="font-display text-lg font-bold text-slate-900">
            <Link
              href={articleHref(a)}
              className="outline-none after:absolute after:inset-0 after:rounded-[24px] focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
            >
              {a.title}
            </Link>
          </h3>
          <p className="leading-relaxed text-slate-600">{a.excerpt}</p>
          <div className="mt-auto flex items-center justify-between pt-2 text-sm text-slate-600">
            <span className="flex items-center gap-1.5">
              <Clock aria-hidden className="size-4" />
              {readingMinutes(a.sections)} min read
            </span>
            <ArrowUpRight
              aria-hidden
              className="size-5 text-blue-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
