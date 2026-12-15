import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, Info, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { faqPageJsonLd } from "@/lib/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { Section } from "@/components/marketing/section";

/**
 * Building blocks for the Phase 1B marketing pages. Each block is one page section with
 * its own heading (aria-labelledby `${id}-heading`). Server components only.
 */

type Tone = "light" | "white" | "dark";
type Heading = {
  /** Section id; the heading id is `${id}-heading`. */
  id: string;
  eyebrow?: string;
  title: string;
  highlight?: readonly string[];
  description?: React.ReactNode;
  tone?: Tone;
};

function Head({ id, eyebrow, title, highlight, description, tone, align }: Heading & { align?: "left" | "center" }) {
  return (
    <SectionHeading
      headingId={`${id}-heading`}
      eyebrow={eyebrow}
      title={title}
      highlight={highlight}
      description={description}
      tone={tone === "dark" ? "dark" : "light"}
      align={align}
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

/** Icon cards in a responsive grid. */
export function FeatureGrid({
  items,
  columns = 3,
  footer,
  ...head
}: Heading & { items: FeatureItem[]; columns?: 2 | 3 | 4; footer?: React.ReactNode }) {
  const dark = head.tone === "dark";
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-10">
        <Head {...head} />
        <ul
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2",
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
                  "group relative flex flex-col gap-4 rounded-[24px] border p-6 transition-shadow",
                  dark ? "border-white/10 bg-white/5" : "border-slate-100 bg-white hover:shadow-soft",
                  it.href && !dark && "hover:border-blue-500/30",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  {Icon ? (
                    <span
                      className={cn(
                        "grid size-12 place-items-center rounded-2xl",
                        dark ? "bg-gold-500/15 text-gold-400" : "bg-accent text-blue-700",
                      )}
                    >
                      <Icon aria-hidden className="size-6" />
                    </span>
                  ) : null}
                  {it.tag ? (
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-semibold",
                        dark ? "bg-white/10 text-white" : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {it.tag}
                    </span>
                  ) : null}
                </div>
                <h3 className={cn("font-display text-xl font-bold", dark ? "text-white" : "text-slate-900")}>
                  {it.href ? (
                    <Link
                      href={it.href}
                      className="outline-none after:absolute after:inset-0 after:rounded-[24px] focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
                    >
                      {it.title}
                    </Link>
                  ) : (
                    it.title
                  )}
                </h3>
                <div className={cn("leading-relaxed", dark ? "text-white/75" : "text-slate-600")}>{it.body}</div>
                {it.href ? (
                  <ArrowUpRight
                    aria-hidden
                    className={cn(
                      "mt-auto size-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
                      dark ? "text-gold-400" : "text-blue-700",
                    )}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
        {footer}
      </div>
    </Section>
  );
}

/** Numbered process steps. */
export function Steps({
  steps,
  footer,
  ...head
}: Heading & { steps: { title: string; body: React.ReactNode }[]; footer?: React.ReactNode }) {
  const dark = head.tone === "dark";
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-10">
        <Head {...head} />
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className={cn(
                "flex flex-col gap-3 rounded-[24px] border p-6",
                dark ? "border-white/10 bg-white/5" : "border-slate-100 bg-white",
              )}
            >
              <span
                aria-hidden
                className={cn("font-mono text-sm font-semibold", dark ? "text-gold-400" : "text-blue-700")}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className={cn("font-display text-lg font-bold", dark ? "text-white" : "text-slate-900")}>
                <span className="sr-only">Step {i + 1}: </span>
                {s.title}
              </h3>
              <div className={cn("leading-relaxed", dark ? "text-white/75" : "text-slate-600")}>{s.body}</div>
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
  const dark = head.tone === "dark";
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className={cn("flex flex-col gap-6", reverse && "lg:order-2")}>
          <Head {...head} />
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
          <div className={cn("relative aspect-[4/3] overflow-hidden rounded-[28px]", reverse && "lg:order-1")}>
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              quality={72}
              className="object-cover"
            />
          </div>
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
      <div className="flex flex-col gap-10">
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
    <div
      className="relative overflow-x-auto rounded-[24px] border border-slate-100 bg-white"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className="w-full min-w-[640px] border-collapse text-left text-sm md:text-base">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50">
            {columns.map((c) => (
              <th key={c} scope="col" className="px-5 py-4 font-semibold text-slate-900">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-slate-100 last:border-0">
              {r.cells.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-5 py-4 align-top font-semibold text-slate-900">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="px-5 py-4 align-top text-slate-600">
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
        <div className="flex flex-col gap-6">
          <Head {...head} />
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
    <div className="flex flex-col divide-y divide-slate-100 border-y border-slate-100">
      {faqs.map((f) => (
        <details key={f.question} name={name} className="group">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-lg font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 [&::-webkit-details-marker]:hidden">
            {f.question}
            <ChevronDown
              aria-hidden
              className="size-5 shrink-0 text-slate-600 transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <p className="pb-5 text-base leading-relaxed whitespace-pre-line text-slate-600">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** Closing call to action on navy. */
export function CtaBand({
  id,
  title,
  highlight,
  body,
  actions,
}: {
  id: string;
  title: string;
  highlight?: string;
  body?: React.ReactNode;
  actions: { href: string; label: string }[];
}) {
  const [before, after] = highlight && title.includes(highlight) ? title.split(highlight) : [title, ""];
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="mx-3 my-3 md:mx-4 md:my-4">
      <div className="relative overflow-hidden rounded-[28px] bg-navy-900 px-6 py-16 text-white md:px-12 md:py-20">
        <div aria-hidden className="absolute -top-32 -right-24 size-[420px] rounded-full bg-blue-700/50 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-20 size-[380px] rounded-full bg-gold-500/15 blur-3xl" />
        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
          <h2 id={`${id}-heading`} className="text-display font-extrabold text-balance">
            {before}
            {highlight && title.includes(highlight) ? <span className="text-gold-400">{highlight}</span> : null}
            {after}
          </h2>
          {body ? <div className="max-w-xl text-lg text-white/80">{body}</div> : null}
          <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            {actions.slice(0, 3).map((a, i) => (
              <Button
                key={a.href}
                asChild
                size="lg"
                variant={i === 0 ? "white" : i === 1 ? "gold" : "glass"}
                arrow={i === 0}
              >
                <Link href={a.href}>{a.label}</Link>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Vertical timeline (milestones, hiring process, claims steps). */
export function TimelineSection({
  items,
  ...head
}: Heading & { items: { label: string; title: string; body?: React.ReactNode; placeholder?: boolean }[] }) {
  const dark = head.tone === "dark";
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
        <Head {...head} />
        <ol
          className={cn("relative flex flex-col gap-8 border-l-2 pl-8", dark ? "border-white/15" : "border-slate-200")}
        >
          {items.map((it) => (
            <li key={it.label + it.title} className="relative">
              <span
                aria-hidden
                className={cn(
                  "absolute top-1.5 -left-[41px] size-4 rounded-full border-4",
                  dark ? "border-navy-900 bg-gold-400" : "border-slate-50 bg-blue-600",
                )}
              />
              <p className={cn("font-mono text-sm font-semibold", dark ? "text-gold-400" : "text-blue-700")}>
                {it.label}
              </p>
              <h3 className={cn("mt-1 font-display text-xl font-bold", dark ? "text-white" : "text-slate-900")}>
                {it.title}
              </h3>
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
        "flex gap-4 rounded-[20px] border p-5",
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
      <div className="flex flex-col gap-10">
        <Head {...head} />
        <div
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] gap-4",
            columns.length > 1 && "md:grid-cols-2",
            columns.length > 2 && "xl:grid-cols-3",
          )}
        >
          {columns.map((c) => (
            <div key={c.title} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
              <h3 className="font-display text-lg font-bold text-slate-900">{c.title}</h3>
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
  align,
  ...head
}: Heading & { children: React.ReactNode; align?: "left" | "center" }) {
  return (
    <Section id={head.id} labelledBy={`${head.id}-heading`} tone={head.tone}>
      <div className="flex flex-col gap-10">
        <Head {...head} align={align} />
        {children}
      </div>
    </Section>
  );
}
