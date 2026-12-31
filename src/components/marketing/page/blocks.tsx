import * as React from "react";
import Link from "next/link";
import { Check, Info, Plus, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { faqPageJsonLd } from "@/lib/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { FramePhoto } from "@/components/marketing/horizon/frame-photo";
import { Section, type SectionTone } from "@/components/marketing/section";

/**
 * Building blocks for the Phase 1B marketing pages. Each block is one page section with
 * its own heading (aria-labelledby `${id}-heading`). Server components only.
 */

type Heading = {
  /** Section id; the heading id is `${id}-heading`. */
  id: string;
  /** What the section is, in a word or two; sits in the margin beside the title. */
  label?: string;
  title: string;
  description?: React.ReactNode;
  tone?: SectionTone;
};

/** Fields whose text is white. */
const isDark = (tone?: SectionTone) => tone === "dark" || tone === "blue";

function Head({ id, label, title, description, tone, layout }: Heading & { layout?: "wide" | "stack" }) {
  return (
    <SectionHeading
      headingId={`${id}-heading`}
      label={label}
      title={title}
      description={description}
      tone={isDark(tone) ? "dark" : "light"}
      layout={layout}
    />
  );
}

/** Inline marker for content the client still has to supply (A5 rule 12). */
export function PlaceholderBadge({
  children = "[PLACEHOLDER]",
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Badge variant="placeholder" className={className}>
      {children}
    </Badge>
  );
}

export type FeatureItem = { icon?: LucideIcon; title: string; body: React.ReactNode; href?: string; tag?: string };

/**
 * Features side by side. One that leads somewhere is a panel that fills with blue from the
 * horizon on hover or focus; one that only informs is plain text under a rule.
 */
export function FeatureGrid({
  items,
  columns = 3,
  footer,
  ...head
}: Heading & { items: FeatureItem[]; columns?: 2 | 3 | 4; footer?: React.ReactNode }) {
  const dark = isDark(head.tone);
  const linked = items.some((it) => it.href);
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-12 md:gap-20">
        <Head {...head} />
        <ul
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2",
            linked ? "gap-4 md:gap-5" : "gap-x-10 gap-y-12 md:gap-y-16",
            columns === 3 && "lg:grid-cols-3",
            columns === 4 && "lg:grid-cols-4",
          )}
        >
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <li
                key={it.title}
                className={cn(
                  "group relative isolate flex flex-col gap-4",
                  it.href
                    ? "fill-rise overflow-hidden rounded-[28px] border p-7 transition-colors duration-300 focus-within:text-white hover:text-white md:p-8"
                    : "border-t pt-7",
                  dark ? "border-white/20" : "border-slate-900/15",
                )}
              >
                {Icon || it.tag ? (
                  <div className="flex items-center justify-between gap-3">
                    {Icon ? (
                      <Icon
                        aria-hidden
                        strokeWidth={1.75}
                        className={cn(
                          "size-9 transition-colors duration-300",
                          dark ? "text-gold-400" : "text-blue-700",
                          it.href && "group-focus-within:text-gold-400 group-hover:text-gold-400",
                        )}
                      />
                    ) : null}
                    {it.tag ? (
                      <span
                        className={cn(
                          "text-sm font-medium",
                          dark ? "text-white/80" : "text-slate-600",
                          it.href && "group-focus-within:text-white group-hover:text-white",
                        )}
                      >
                        {it.tag}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <h3 className="font-display text-2xl leading-tight font-bold tracking-[-0.02em]">
                  {it.href ? (
                    <Link
                      href={it.href}
                      className="outline-none after:absolute after:inset-0 after:rounded-[27px] focus-visible:after:ring-2 focus-visible:after:ring-gold-400 focus-visible:after:ring-inset"
                    >
                      {it.title}
                    </Link>
                  ) : (
                    it.title
                  )}
                </h3>
                <div
                  className={cn(
                    "leading-relaxed transition-colors duration-300",
                    dark ? "text-white/80" : "text-slate-600",
                    it.href && "group-focus-within:text-white/90 group-hover:text-white/90",
                  )}
                >
                  {it.body}
                </div>
              </li>
            );
          })}
        </ul>
        {footer}
      </div>
    </Section>
  );
}

/** A process: the steps in order along one line. */
export function Steps({
  steps,
  footer,
  ...head
}: Heading & { steps: { title: string; body: React.ReactNode }[]; footer?: React.ReactNode }) {
  const dark = isDark(head.tone);
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-12 md:gap-20">
        <Head {...head} />
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-y-10 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className={cn(
                "relative flex flex-col gap-3 border-t-2 pt-8 pr-8 before:absolute before:-top-[7.5px] before:left-0 before:size-[13px] before:rounded-full",
                dark ? "border-white/25 before:bg-gold-500" : "border-slate-900/15 before:bg-blue-700",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "font-display text-6xl leading-none font-extrabold tracking-[-0.05em]",
                  dark ? "text-gold-400" : "text-blue-700",
                )}
              >
                {i + 1}
              </span>
              <h3 className="mt-2 font-display text-2xl leading-tight font-bold tracking-[-0.02em]">
                <span className="sr-only">Step {i + 1}: </span>
                {s.title}
              </h3>
              <div className={cn("leading-relaxed", dark ? "text-white/80" : "text-slate-600")}>{s.body}</div>
            </li>
          ))}
        </ol>
        {footer}
      </div>
    </Section>
  );
}

/** Photo beside copy, with optional bullet list and actions. */
export function SplitFeature({
  body,
  bullets,
  image,
  reverse,
  actions,
  aside,
  ...head
}: Heading & {
  body?: React.ReactNode;
  bullets?: React.ReactNode[];
  image?: { src: string; alt: string };
  /** Shown instead of the photo (for example a map or a diagram). */
  aside?: React.ReactNode;
  reverse?: boolean;
  actions?: { href: string; label: string }[];
}) {
  const dark = isDark(head.tone);
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div className={cn("flex flex-col gap-7", reverse && "lg:order-2")}>
          <Head {...head} layout="stack" />
          {body ? (
            <div
              className={cn("flex flex-col gap-4 text-lg leading-relaxed", dark ? "text-white/80" : "text-slate-600")}
            >
              {body}
            </div>
          ) : null}
          {bullets?.length ? (
            <ul className="flex flex-col gap-3">
              {bullets.map((b, i) => (
                <li key={i} className={cn("flex gap-3", dark ? "text-white/85" : "text-slate-700")}>
                  <Check aria-hidden className={cn("mt-1 size-5 shrink-0", dark ? "text-gold-400" : "text-blue-600")} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {actions?.length ? (
            <div className="flex flex-wrap gap-3">
              {actions.map((a, i) => (
                <Button
                  key={a.href}
                  asChild
                  variant={i === 0 ? (dark ? "gold" : "primary") : dark ? "glass" : "outline"}
                  arrow={i === 0}
                >
                  <Link href={a.href}>{a.label}</Link>
                </Button>
              ))}
            </div>
          ) : null}
        </div>
        {aside ? (
          <div className={cn(reverse && "lg:order-1")}>{aside}</div>
        ) : image ? (
          <FramePhoto
            src={image.src}
            alt={image.alt}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className={cn("aspect-[4/3] lg:aspect-[5/6] xl:aspect-square", reverse && "lg:order-1")}
          />
        ) : null}
      </div>
    </Section>
  );
}

/** Accessible data table inside a section (scrolls sideways on small screens). */
export function TableSection({
  caption,
  columns,
  rows,
  footer,
  ...head
}: Heading & {
  caption: string;
  columns: string[];
  rows: { key: string; cells: React.ReactNode[] }[];
  footer?: React.ReactNode;
}) {
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-12 md:gap-20">
        <Head {...head} />
        <SimpleTable caption={caption} columns={columns} rows={rows} />
        {footer}
      </div>
    </Section>
  );
}

export function SimpleTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: { key: string; cells: React.ReactNode[] }[];
}) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[640px] border-collapse text-left text-base">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-slate-900/20">
            {columns.map((c) => (
              <th key={c} scope="col" className="pr-6 pb-3 text-sm font-medium text-slate-600">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-slate-900/15 transition-colors hover:bg-blue-500/[0.06]">
              {r.cells.map((cell, i) =>
                i === 0 ? (
                  <th
                    key={i}
                    scope="row"
                    className="py-5 pr-6 align-top font-display text-lg font-bold tracking-[-0.01em] text-slate-900"
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="py-5 pr-6 align-top text-slate-600">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type FaqItem = { question: string; answer: string };

/** FAQ accordion (native <details>, works without JS). Emits FAQPage JSON-LD unless `jsonLd` is false. */
export function FaqSection({
  faqs,
  jsonLd = true,
  moreHref = "/faq",
  ...head
}: Heading & { faqs: FaqItem[]; jsonLd?: boolean; moreHref?: string | null }) {
  if (faqs.length === 0) return null;
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone ?? "white"}>
      {jsonLd ? <JsonLd data={faqPageJsonLd(faqs)} /> : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div className="flex flex-col gap-7 lg:sticky lg:top-32 lg:self-start">
          <Head {...head} layout="stack" />
          {moreHref ? (
            <Button asChild variant="outline" arrow className="w-fit">
              <Link href={moreHref}>See all questions</Link>
            </Button>
          ) : null}
        </div>
        <FaqList faqs={faqs} name={`${head.id}-faq`} />
      </div>
    </Section>
  );
}

export function FaqList({ faqs, name }: { faqs: FaqItem[]; name?: string }) {
  return (
    <div className="border-t border-slate-900/20">
      {faqs.map((f) => (
        <details key={f.question} name={name} className="disclosure group border-b border-slate-900/15">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-6 font-display text-xl leading-snug font-bold tracking-[-0.015em] text-slate-900 transition-colors outline-none hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 md:text-2xl [&::-webkit-details-marker]:hidden">
            {f.question}
            <Plus
              aria-hidden
              strokeWidth={2.25}
              className="size-7 shrink-0 text-blue-700 transition-transform duration-300 ease-out-soft group-open:rotate-45"
            />
          </summary>
          <p className="max-w-[65ch] pb-7 text-base leading-relaxed whitespace-pre-line text-slate-600 md:text-lg">
            {f.answer}
          </p>
        </details>
      ))}
    </div>
  );
}

/** Closing call to action: the brand blue, edge to edge. */
export function CtaBand({
  id,
  title,
  body,
  actions,
}: {
  id: string;
  title: string;
  body?: React.ReactNode;
  actions: { href: string; label: string }[];
}) {
  return (
    <Section id={id} labelledBy={`${id}-heading`} tone="blue">
      <div className="flex flex-col gap-10 md:gap-14">
        <h2 id={`${id}-heading`} className="rise-in max-w-[26ch] text-headline font-extrabold text-balance">
          {title}
        </h2>
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          {body ? <div className="max-w-[64ch] text-lg leading-relaxed text-white/85">{body}</div> : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {actions.slice(0, 3).map((a, i) => (
              <Button key={a.href} asChild size="lg" variant={i === 0 ? "gold" : "glass"} arrow={i === 0}>
                <Link href={a.href}>{a.label}</Link>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

/** Vertical timeline (milestones, hiring process, claims steps). */
export function TimelineSection({
  items,
  ...head
}: Heading & { items: { label: string; title: string; body?: React.ReactNode; placeholder?: boolean }[] }) {
  const dark = isDark(head.tone);
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <Head {...head} layout="stack" />
        </div>
        <ol className={cn("route-host flex flex-col gap-12", dark ? "text-white" : "text-slate-900")}>
          <span aria-hidden />
          <span aria-hidden className="route-line" />
          {items.map((it) => (
            <li key={it.label + it.title}>
              <p className={cn("text-[15px] font-semibold", dark ? "text-gold-400" : "text-blue-700")}>{it.label}</p>
              <h3 className="mt-1 font-display text-2xl leading-tight font-bold tracking-[-0.02em]">{it.title}</h3>
              {it.body ? (
                <div className={cn("mt-2 leading-relaxed", dark ? "text-white/75" : "text-slate-600")}>{it.body}</div>
              ) : null}
              {it.placeholder ? (
                <PlaceholderBadge className="mt-3">[PLACEHOLDER: confirm with JMS]</PlaceholderBadge>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

/** Short highlighted note (disclosures, honest platform limits). */
export function Callout({
  title,
  children,
  tone = "info",
}: {
  title: string;
  children: React.ReactNode;
  tone?: "info" | "warning";
}) {
  return (
    <div
      role="note"
      className={cn(
        "flex gap-4 rounded-2xl border p-5",
        tone === "info"
          ? "border-blue-500/20 bg-accent text-slate-700"
          : "border-warning/30 bg-gold-100 text-slate-900",
      )}
    >
      <Info
        aria-hidden
        className={cn("mt-0.5 size-5 shrink-0", tone === "info" ? "text-blue-700" : "text-[#8a4b00]")}
      />
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-slate-900">{title}</p>
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

/** Two or three columns of checklists (requirements, do / don't). */
export function ChecklistColumns({
  columns,
  footer,
  ...head
}: Heading & {
  columns: { title: string; items: React.ReactNode[]; kind?: "do" | "dont" }[];
  footer?: React.ReactNode;
}) {
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-12 md:gap-20">
        <Head {...head} />
        <div
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-12",
            columns.length > 1 && "md:grid-cols-2",
            columns.length > 2 && "xl:grid-cols-3",
          )}
        >
          {columns.map((c) => (
            <div key={c.title} className="flex flex-col gap-5 border-t border-slate-900/20 pt-5">
              <h3 className="font-display text-2xl font-bold tracking-[-0.02em] text-slate-900">{c.title}</h3>
              <ul className="flex flex-col gap-3">
                {c.items.map((it, i) => (
                  <li key={i} className="flex gap-3 text-slate-700">
                    {c.kind === "dont" ? (
                      <span
                        aria-hidden
                        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-danger/10 text-xs font-bold text-[#a51b1b]"
                      >
                        ✕
                      </span>
                    ) : (
                      <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-blue-600" />
                    )}
                    <span>
                      {c.kind === "dont" ? <span className="sr-only">Don&apos;t: </span> : null}
                      {it}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {footer}
      </div>
    </Section>
  );
}

/** Free-form section with the standard heading. */
export function BlockSection({
  children,
  compact,
  ...head
}: Heading & {
  children: React.ReactNode;
  /** Tighter spacing, for a section whose panels should fit one screen with their heading. */
  compact?: boolean;
}) {
  return (
    <Section
      id={head.id}
      labelledBy={`${head.id}-heading`}
      tone={head.tone}
      className={compact ? "scroll-mt-14 md:py-14" : undefined}
    >
      <div className={cn("flex flex-col", compact ? "gap-8 md:gap-9" : "gap-12 md:gap-20")}>
        <Head {...head} />
        {children}
      </div>
    </Section>
  );
}
