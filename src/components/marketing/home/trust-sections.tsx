import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, MessageCircle, Quote } from "lucide-react";

import { PARTNER_TRACKS, PILLARS } from "@/content/home";
import { brand } from "@/lib/config/brand";
import type { BlogPostCard, Faq, Testimonial } from "@/lib/content/schema";
import { whatsappUrl } from "@/lib/marketing/contact";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Section } from "@/components/marketing/section";

/** §15 Why JMS: the four flyer pillars. */
export function WhyJms() {
  return (
    <Section labelledBy="why-heading">
      <div className="flex flex-col gap-10">
        <SectionHeading
          headingId="why-heading"
          eyebrow="Why JMS"
          title={brand.lines.pillars}
          highlight={["Secure."]}
          description={brand.tagline}
        />
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {PILLARS.map((p, i) => {
            const Icon = p.icon;
            return (
              <li
                key={p.title}
                className={
                  i === 0
                    ? "flex flex-col gap-6 rounded-[28px] bg-blue-700 p-7 text-white"
                    : "flex flex-col gap-6 rounded-[28px] border border-slate-100 bg-white p-7"
                }
              >
                <span
                  className={
                    i === 0
                      ? "grid size-14 place-items-center rounded-2xl bg-gold-500 text-navy-950"
                      : "grid size-14 place-items-center rounded-2xl bg-blue-700/8 text-blue-700"
                  }
                >
                  <Icon aria-hidden className="size-7" />
                </span>
                <h3
                  className={
                    i === 0 ? "font-display text-2xl font-bold" : "font-display text-2xl font-bold text-slate-900"
                  }
                >
                  {p.title}
                </h3>
                <p className={i === 0 ? "leading-relaxed text-white/85" : "leading-relaxed text-slate-600"}>{p.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}

/**
 * §16 Testimonials. Only approved, real reviews appear in production; the seeded
 * samples show in development and previews with a visible placeholder label.
 */
export function Testimonials({ items }: { items: Testimonial[] }) {
  if (items.length === 0) return null;
  return (
    <Section labelledBy="testimonials-heading" tone="white">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <SectionHeading
            headingId="testimonials-heading"
            eyebrow="Customer stories"
            title="What our customers say."
            highlight={["customers"]}
          />
          {items.some((t) => t.placeholder) ? (
            <Badge variant="placeholder">[PLACEHOLDER: replace with real customer reviews]</Badge>
          ) : null}
        </div>
        {/* Swipeable on phones: focusable so keyboard users can scroll it too (WCAG 2.1.1). */}
        <ul tabIndex={0} aria-label="Customer reviews" className="-mx-5 flex snap-x snap-mandatory rounded-[28px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 [scrollbar-width:none] gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
          {items.map((t) => (
            <li key={t.id} className="w-[85%] shrink-0 snap-start md:w-auto">
              <figure className="flex h-full flex-col gap-6 rounded-[28px] bg-slate-50 p-7">
                <Quote aria-hidden className="size-8 text-gold-500" />
                <blockquote className="flex-1 text-lg leading-relaxed text-slate-900">{t.quote}</blockquote>
                <figcaption className="flex flex-col">
                  <span className="font-semibold text-slate-900">{t.author}</span>
                  <span className="text-sm text-slate-600">{[t.role, t.location].filter(Boolean).join(" · ")}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/** §17 Partner with JMS. */
export function PartnerCta() {
  return (
    <Section labelledBy="partner-heading">
      <div className="flex flex-col gap-10">
        <SectionHeading
          headingId="partner-heading"
          eyebrow="Partner with JMS"
          title="Grow with us, on two wheels or a whole fleet."
          highlight={["Grow with us"]}
          description="Every application is reviewed by the JMS partner team before you can take jobs."
        />
        <div className="grid gap-4 lg:grid-cols-2">
          {PARTNER_TRACKS.map((p, i) => {
            const Icon = p.icon;
            const dark = i === 1;
            return (
              <article
                key={p.title}
                className={
                  dark
                    ? "flex flex-col gap-6 rounded-[28px] bg-navy-900 p-8 text-white md:p-10"
                    : "flex flex-col gap-6 rounded-[28px] border border-slate-100 bg-white p-8 md:p-10"
                }
              >
                <span
                  className={
                    dark
                      ? "grid size-14 place-items-center rounded-2xl bg-gold-500 text-navy-950"
                      : "grid size-14 place-items-center rounded-2xl bg-blue-700 text-white"
                  }
                >
                  <Icon aria-hidden className="size-7" />
                </span>
                <h3
                  className={
                    dark ? "font-display text-title font-bold" : "font-display text-title font-bold text-slate-900"
                  }
                >
                  {p.title}
                </h3>
                <p className={dark ? "text-white/80" : "text-slate-600"}>{p.body}</p>
                <ul className="flex flex-col gap-3">
                  {p.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-3">
                      <Check
                        aria-hidden
                        className={
                          dark ? "mt-0.5 size-5 shrink-0 text-gold-400" : "mt-0.5 size-5 shrink-0 text-blue-700"
                        }
                      />
                      <span className={dark ? "text-white/90" : "text-slate-900"}>{b}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild variant={dark ? "gold" : "primary"} arrow className="mt-auto w-fit">
                  <Link href={p.href}>{p.cta}</Link>
                </Button>
              </article>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

/** §18 FAQ preview (client accordion inside a server section). */
export function FaqPreview({ faqs }: { faqs: Faq[] }) {
  const top = faqs.filter((f) => f.featured).slice(0, 8);
  if (top.length === 0) return null;
  return (
    <Section labelledBy="faq-heading" tone="white">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
        <div className="flex flex-col gap-6">
          <SectionHeading
            headingId="faq-heading"
            eyebrow="FAQ"
            title="Questions people ask before they ship."
            highlight={["before they ship"]}
          />
          <Button asChild variant="outline" arrow className="w-fit">
            <Link href="/faq">See all questions</Link>
          </Button>
        </div>
        {/* Native disclosure: works without JavaScript and keeps every answer in the HTML. */}
        <div className="flex flex-col divide-y divide-slate-100 border-y border-slate-100">
          {top.map((f) => (
            <details key={f.id} name="home-faq" className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-lg font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 [&::-webkit-details-marker]:hidden">
                {f.question}
                <ChevronDown
                  aria-hidden
                  className="size-5 shrink-0 text-slate-600 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="pb-5 text-base leading-relaxed text-slate-600">{f.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}

/** §19 Latest from the blog. */
export function BlogCards({ posts }: { posts: BlogPostCard[] }) {
  if (posts.length === 0) return null;
  const date = new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
  return (
    <Section labelledBy="blog-heading">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            headingId="blog-heading"
            eyebrow="From the blog"
            title="Shipping guides and JMS news."
            highlight={["Shipping guides"]}
          />
          <Button asChild variant="outline" arrow>
            <Link href="/blog">All articles</Link>
          </Button>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {posts.map((p) => (
            <li key={p.slug}>
              <article className="group relative flex h-full flex-col overflow-hidden rounded-[28px] border border-slate-100 bg-white">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image
                    src={p.coverImage}
                    alt={p.coverAlt}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  {p.placeholder ? (
                    <Badge variant="placeholder" className="absolute top-3 left-3">
                      [PLACEHOLDER: draft article]
                    </Badge>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <p className="text-xs font-semibold tracking-[0.12em] text-blue-700 uppercase">{p.category}</p>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    <Link
                      href={`/blog/${p.slug}`}
                      className="outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
                    >
                      {p.title}
                    </Link>
                  </h3>
                  <p className="text-slate-600">{p.excerpt}</p>
                  <p className="mt-auto flex items-center justify-between pt-2 text-sm text-slate-600">
                    <span>
                      <time dateTime={p.publishedAt}>{date.format(new Date(p.publishedAt))}</time> · {p.readMinutes} min
                      read
                    </span>
                    <ArrowUpRight aria-hidden className="size-5 text-blue-700" />
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/** §20 Final CTA. WhatsApp appears only once a number is configured. */
export function FinalCta() {
  const wa = whatsappUrl("Hello JMS, I'd like to send a package.");
  return (
    <section aria-labelledby="final-cta-heading" className="mx-3 my-3 md:mx-4 md:my-4">
      <div className="relative overflow-hidden rounded-[28px] bg-navy-900 px-6 py-16 text-white md:px-12 md:py-24">
        <div aria-hidden className="absolute -top-32 -right-24 size-[420px] rounded-full bg-blue-700/50 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-20 size-[380px] rounded-full bg-gold-500/15 blur-3xl" />
        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
          <h2 id="final-cta-heading" className="text-display font-extrabold text-balance">
            Ship with JMS today. <span className="text-gold-400">{brand.lines.anytime}</span>
          </h2>
          <p className="max-w-xl text-lg text-white/80">{brand.lines.global}</p>
          <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            <Button asChild variant="white" size="lg" arrow>
              <Link href="/ship">Send a Package</Link>
            </Button>
            <Button asChild variant="gold" size="lg">
              <Link href="/ship#quote">Get a Quote</Link>
            </Button>
            {wa ? (
              <Button asChild variant="glass" size="lg">
                <a href={wa} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden />
                  Talk to us on WhatsApp
                </a>
              </Button>
            ) : (
              <Button asChild variant="glass" size="lg">
                <Link href="/contact">Contact us</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
