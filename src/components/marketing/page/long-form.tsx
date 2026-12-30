import * as React from "react";

import { cn } from "@/lib/utils";
import type { ProseBlock, ProseSection } from "@/lib/content/prose";
import { WhenKnown } from "@/components/marketing/placeholder-values";
import { PlaceholderBadge } from "./blocks";

function Block({ block }: { block: ProseBlock }) {
  if (typeof block === "string") return <p>{block}</p>;
  if ("list" in block)
    return (
      <ul className="list-disc space-y-2 pl-6 marker:text-blue-600">
        {block.list.map((li, i) => (
          <li key={i}>{li}</li>
        ))}
      </ul>
    );
  if ("ordered" in block)
    return (
      <ol className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-blue-700">
        {block.ordered.map((li, i) => (
          <li key={i}>{li}</li>
        ))}
      </ol>
    );
  if ("note" in block)
    return (
      <div role="note" className="rounded-2xl border border-blue-500/20 bg-accent p-5 text-slate-700">
        {block.title ? <p className="font-semibold text-slate-900">{block.title}</p> : null}
        <p>{block.note}</p>
      </div>
    );
  return (
    <WhenKnown token={block.placeholder}>
      <p>
        <PlaceholderBadge>{block.placeholder}</PlaceholderBadge>
      </p>
    </WhenKnown>
  );
}

/**
 * Long-form layout with a sticky table of contents (legal pages, articles). On small
 * screens the contents list sits above the text in a collapsible <details>.
 */
export function LongForm({
  sections,
  aside,
  intro,
  className,
}: {
  sections: ProseSection[];
  /** Extra content under the table of contents (share buttons, related links). */
  aside?: React.ReactNode;
  intro?: React.ReactNode;
  className?: string;
}) {
  const toc = (
    <ol className="flex flex-col gap-1 text-sm">
      {sections.map((s, i) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            className="flex gap-2 rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            <span aria-hidden className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
              {String(i + 1).padStart(2, "0")}
            </span>
            {s.heading}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <div
      className={cn(
        "mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-10 px-5 py-12 md:px-10 md:py-16 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-16",
        className,
      )}
    >
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <details className="group rounded-2xl border border-slate-900/15 bg-white p-2 lg:hidden">
          <summary className="cursor-pointer list-none px-3 py-2 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
            On this page
          </summary>
          <nav aria-label="On this page (mobile)">{toc}</nav>
        </details>
        <nav aria-label="On this page" className="hidden flex-col gap-3 lg:flex">
          <p className="px-3 text-sm font-semibold text-slate-600">On this page</p>
          {toc}
        </nav>
        {aside ? <div className="mt-6 flex flex-col gap-4">{aside}</div> : null}
      </aside>
      <div className="flex max-w-3xl min-w-0 flex-col gap-12">
        {intro ? <div className="text-lg leading-relaxed text-slate-700">{intro}</div> : null}
        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-28">
            <h2 id={`${s.id}-h`} className="font-display text-2xl font-bold text-slate-900 md:text-3xl">
              {s.heading}
            </h2>
            <div className="mt-4 flex flex-col gap-4 text-base leading-relaxed text-slate-700 md:text-lg">
              {s.body.map((b, i) => (
                <Block key={i} block={b} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
