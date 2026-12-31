import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { PARTNER_TRACKS, PILLARS } from "@/content/home";
import { brand } from "@/lib/config/brand";
import type { BlogPostCard, Faq, Testimonial } from "@/lib/content/schema";
import { whatsappUrl } from "@/lib/marketing/contact";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { ReadBadge } from "@/components/marketing/editorial/read-badge";
import { FaqList } from "@/components/marketing/page/blocks";
import { Section } from "@/components/marketing/section";
import { PhotoPanels } from "./photo-panels";
import { getContact } from "@/server/content/settings";

/** §15 Why JMS: the promise at full width, then the four flyer pillars. */
export function WhyJms() {
  return (
    <Section labelledBy="why-heading" className="overflow-x-clip">
      <div className="flex flex-col gap-14 md:gap-24">
        <h2
          id="why-heading"
          className="drift-left w-max font-display text-[clamp(3.5rem,13.5vw,13.5rem)] leading-[0.86] font-extrabold tracking-[-0.06em] whitespace-nowrap text-blue-700"
        >
          {brand.lines.pillars}
        </h2>
        <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <li key={p.title} className="flex flex-col gap-3">
                <span aria-hidden className="grid size-16 place-items-center rounded-full bg-gold-500 text-navy-950">
                  <Icon strokeWidth={1.75} className="size-7" />
                </span>
                <h3 className="mt-3 font-display text-2xl leading-tight font-bold tracking-[-0.02em] text-slate-900">
                  {p.title}
                </h3>
                <p className="leading-relaxed text-slate-600">{p.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}

/** §16 Testimonials: approved, real reviews only. No reviews yet, no section. */
export function Testimonials({ items }: { items: Testimonial[] }) {
  if (items.length === 0) return null;
  return (
    <Section labelledBy="testimonials-heading" tone="white">
      <div className="flex flex-col gap-12 md:gap-20">
        <SectionHeading headingId="testimonials-heading" title="What our customers say." />
        {/* Swipeable on phones: focusable so keyboard users can scroll it too (WCAG 2.1.1). */}
        <ul
          tabIndex={0}
          aria-label="Customer reviews"
          className="-mx-5 no-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-8 overflow-x-auto px-5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 md:mx-0 md:grid md:grid-cols-3 md:gap-12 md:overflow-visible md:px-0"
        >
          {items.map((t) => (
            <li key={t.id} className="w-[85%] shrink-0 snap-start md:w-auto">
              <figure className="flex h-full flex-col gap-8 border-t border-slate-900/20 pt-6">
                <blockquote className="flex-1 font-display text-2xl leading-snug font-bold tracking-[-0.02em] text-slate-900 md:text-[1.75rem]">
                  {t.quote}
                </blockquote>
                <figcaption className="flex flex-col">
                  <span className="font-semibold text-slate-900">{t.author}</span>
                  <span className="text-slate-600">{[t.role, t.location].filter(Boolean).join(", ")}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

const PARTNER_PHOTOS = [
  { image: "/images/hero/golden-hour-delivery-ride.jpg", focus: "80% 50%" },
  { image: "/images/hero/dusk-cargo-loading-operation.jpg", focus: "70% 50%" },
] as const;

/** §17 Partner with JMS: riders and companies, side by side. */
export function PartnerCta() {
  return (
    <section
      aria-labelledby="partner-heading"
      data-field="light"
      suppressHydrationWarning
      className="relative bg-slate-50 py-16 md:py-24"
    >
      <SectionHeading
        headingId="partner-heading"
        title="Grow with us, on two wheels or a whole fleet."
        description="Every application is reviewed by the JMS partner team before you can take jobs."
        className="mx-auto w-full max-w-[1560px] px-5 pb-14 md:px-10 md:pb-20 lg:px-14"
      />
      <PhotoPanels
        size="headline"
        panels={PARTNER_TRACKS.map((p, i) => ({
          href: p.href,
          title: p.title,
          body: (
            <ul className="flex flex-col gap-1.5">
              {p.benefits.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          ),
          cta: p.cta,
          ...PARTNER_PHOTOS[i]!,
        }))}
      />
    </section>
  );
}

/** §18 FAQ preview. */
export function FaqPreview({ faqs }: { faqs: Faq[] }) {
  const top = faqs.filter((f) => f.featured).slice(0, 8);
  if (top.length === 0) return null;
  return (
    <Section labelledBy="faq-heading">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col items-start gap-8 lg:sticky lg:top-32 lg:col-span-5 lg:self-start">
          <h2 id="faq-heading" className="rise-in text-column font-extrabold text-balance text-slate-900">
            Questions people ask before they ship.
          </h2>
          <Button asChild variant="outline" arrow>
            <Link href="/faq">See all questions</Link>
          </Button>
        </div>
        <div className="lg:col-span-7">
          <FaqList faqs={top} name="home-faq" />
        </div>
      </div>
    </Section>
  );
}

/** §19 Latest from the blog: the newest article large, the others beside it. */
export function BlogCards({ posts }: { posts: BlogPostCard[] }) {
  if (posts.length === 0) return null;
  const date = new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
  return (
    <Section labelledBy="blog-heading" tone="white">
      <div className="flex flex-col gap-10 md:gap-14">
        <SectionHeading
          headingId="blog-heading"
          title="Shipping guides and JMS news."
          actions={
            <Button asChild variant="outline" arrow>
              <Link href="/blog">All articles</Link>
            </Button>
          }
        />
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-14 lg:grid-cols-12 lg:grid-rows-2">
          {posts.map((p, i) => (
            <li key={p.slug} className={i === 0 ? "lg:col-span-7 lg:row-span-2" : "lg:col-span-5"}>
              <article
                className={
                  i === 0
                    ? "group relative flex h-full flex-col gap-6"
                    : "group relative flex h-full flex-col gap-6 sm:flex-row lg:gap-8"
                }
              >
                <div
                  className={
                    i === 0
                      ? "relative aspect-[4/3] overflow-hidden rounded-[28px] lg:aspect-auto lg:min-h-[420px] lg:flex-1"
                      : "relative aspect-[4/3] shrink-0 overflow-hidden rounded-[22px] sm:w-2/5"
                  }
                >
                  <Image
                    src={p.coverImage}
                    alt={p.coverAlt}
                    fill
                    sizes={
                      i === 0
                        ? "(min-width: 1024px) 55vw, 100vw"
                        : "(min-width: 1024px) 18vw, (min-width: 640px) 40vw, 100vw"
                    }
                    className="object-cover transition-transform duration-1000 ease-out-soft group-hover:scale-105 motion-reduce:transform-none"
                  />
                  <ReadBadge className={i === 0 ? undefined : "right-3 bottom-3"} />
                </div>
                <div className="flex flex-col gap-3">
                  <h3
                    className={
                      i === 0
                        ? "max-w-[20ch] font-display text-display font-extrabold tracking-[-0.03em] text-slate-900"
                        : "font-display text-2xl leading-tight font-bold tracking-[-0.02em] text-slate-900"
                    }
                  >
                    <Link
                      href={`/blog/${p.slug}`}
                      className="outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
                    >
                      <span className="ink-title">{p.title}</span>
                    </Link>
                  </h3>
                  <p
                    className={
                      i === 0 ? "max-w-[60ch] text-lg leading-relaxed text-slate-600" : "leading-relaxed text-slate-600"
                    }
                  >
                    {p.excerpt}
                  </p>
                  <p className="text-[15px] text-slate-600">
                    <time dateTime={p.publishedAt}>{date.format(new Date(p.publishedAt))}</time>, {p.readMinutes} min
                    read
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
export async function FinalCta() {
  const wa = whatsappUrl("Hello JMS, I'd like to send a package.", (await getContact()).whatsapp);
  return (
    <Section labelledBy="final-cta-heading" tone="blue" className="md:py-44">
      <div className="flex flex-col gap-12 md:gap-20">
        <h2
          id="final-cta-heading"
          className="rise-in font-display text-[clamp(3rem,9.6vw,10rem)] leading-[0.88] font-extrabold tracking-[-0.055em] text-balance"
        >
          Ship with JMS today. {brand.lines.anytime}
        </h2>
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <p className="max-w-[30ch] text-xl leading-relaxed text-white/85 md:text-2xl">{brand.lines.global}</p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            <Button asChild variant="gold" size="lg" arrow className="justify-between">
              <Link href="/ship">Send a Package</Link>
            </Button>
            <Button asChild variant="white" size="lg">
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
    </Section>
  );
}
