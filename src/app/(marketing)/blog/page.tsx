import { Suspense } from "react";
import Link from "next/link";
import { BookOpen, Calculator, Globe2, MapPinned, Package, ScanSearch, ShieldCheck, Store } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { Section } from "@/components/marketing/section";
import { PageHero } from "@/components/marketing/page/page-hero";
import { BlockSection, CtaBand, FaqSection, FeatureGrid, SplitFeature } from "@/components/marketing/page/blocks";
import { SectionHeading } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { BlogBrowser, CategoryLink } from "@/components/marketing/editorial/blog-browser";
import { blogCategories } from "@/components/marketing/editorial/blog-filter";
import { NewsletterSection } from "@/components/marketing/editorial/newsletter-section";
import { PostCard } from "@/components/marketing/editorial/post-card";
import { getBlogPosts } from "./_lib/posts";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Blog: shipping guides and JMS news",
  eyebrow: "Blog",
  path: "/blog",
  description:
    "Practical guides to packing, pricing, tracking, customs and shopping from abroad, written for customers and businesses shipping across Nigeria, West Africa and beyond.",
});

/** Pagination is client-side (see blog-filter.ts): search and category filter run over the full list in the browser. */

const CATEGORY_INFO: Record<string, { icon: typeof Package; body: string }> = {
  "Shipping guides": { icon: Package, body: "Packing, pricing and tracking: the basics of sending a parcel with JMS." },
  International: { icon: Globe2, body: "Customs, documents and shopping from stores abroad." },
  Business: { icon: Store, body: "Tips and tools for online sellers and regular shippers." },
};

/** A reading path for new customers. Not a popularity ranking: we have no view data yet. */
const START_HERE = [
  "how-to-pack-a-parcel",
  "volumetric-weight-explained",
  "how-to-track-a-parcel",
  "shipping-from-nigeria-to-ghana",
  "buy-and-ship-guide",
  "ecommerce-shipping-tips",
];

const FAQS = [
  {
    question: "Are these guides legal or customs advice?",
    answer:
      "No. They explain general concepts in plain language. Customs rules, duties and permits are decided by the authorities and can change, so check with our team about a specific shipment before you book.",
  },
  {
    question: "Where do the numbers in the guides come from?",
    answer:
      "Figures such as volumetric divisors, tracking stages and the tracking ID format come straight from the JMS platform, so the guides always match what you see when you book and track. We do not quote duty rates or legal thresholds as fact.",
  },
  {
    question: "Can I suggest a topic?",
    answer:
      "Yes, please do. Tell us what you would like explained through the contact page and we will consider it for a future guide.",
  },
  {
    question: "I can't find a guide about my route. Where should I look?",
    answer:
      "Our network page shows the routes we serve today and those coming soon. For anything specific to your shipment, our support team can help.",
  },
];

export default async function BlogPage() {
  const posts = await getBlogPosts();
  const featured = posts[0] ?? null;
  const categories = blogCategories(posts);
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const startHere = START_HERE.flatMap((s) => bySlug.get(s) ?? []);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[{ name: "Blog", href: "/blog" }]}
        eyebrow="JMS blog"
        title="Shipping guides that save you time and money."
        highlight={["save you time and money."]}
        description="Plain-language guides to packing, pricing, tracking and customs, for people and businesses sending across Nigeria, West Africa and beyond."
        image={{
          src: "/images/hero/golden-hour-delivery-ride.jpg",
          alt: "A dispatch rider on a delivery at golden hour",
        }}
        actions={[
          { href: "#articles", label: "Browse guides" },
          { href: "/ship", label: "Get a quote" },
        ]}
      />

      {/* 2. Featured */}
      <Suspense fallback={<BelowFold />}>
        {featured ? (
          <Section id="featured" labelledBy="featured-heading">
            <div className="flex flex-col gap-10">
              <SectionHeading
                headingId="featured-heading"
                eyebrow="Featured guide"
                title="Start with the one most people need."
                highlight={["most people need"]}
              />
              <PostCard post={featured} featured as="h3" />
            </div>
          </Section>
        ) : (
          <BlockSection
            id="featured"
            eyebrow="Coming soon"
            title="Our first guides are on the way."
            highlight={["on the way"]}
            description="We are finishing a set of practical guides on packing, pricing, tracking and customs. Subscribe below and we will tell you when they are live."
          >
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="primary" arrow>
                <Link href="/support">Visit the help centre</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/faq">Read the FAQ</Link>
              </Button>
            </div>
          </BlockSection>
        )}
      </Suspense>

      {/* 3. All articles: search, categories, pagination */}
      <Suspense>
        {posts.length ? (
          <BlockSection
            id="articles"
            tone="white"
            eyebrow="All guides"
            title="Find the answer you need."
            highlight={["answer"]}
          >
            <BlogBrowser
              posts={posts}
              categories={categories}
              featuredSlug={featured?.slug ?? null}
              sectionId="articles"
            />
          </BlockSection>
        ) : null}
      </Suspense>

      {/* 4. Categories */}
      <Suspense>
        {categories.length ? (
          <BlockSection
            id="categories"
            eyebrow="Topics"
            title="Browse by topic."
            highlight={["topic"]}
            description="Every guide sits in one topic. Pick one to filter the list."
          >
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
              {categories.map((c) => {
                const info = CATEGORY_INFO[c.name] ?? { icon: BookOpen, body: `Guides about ${c.name.toLowerCase()}.` };
                return (
                  <li key={c.slug}>
                    <CategoryLink
                      slug={c.slug}
                      sectionId="articles"
                      className="group flex h-full flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6 transition-shadow outline-none hover:border-blue-500/30 hover:shadow-soft focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                          <info.icon aria-hidden className="size-6" />
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                          {c.count === 1 ? "1 guide" : `${c.count} guides`}
                        </span>
                      </span>
                      <span className="font-display text-xl font-bold text-slate-900">{c.name}</span>
                      <span className="leading-relaxed text-slate-600">{info.body}</span>
                    </CategoryLink>
                  </li>
                );
              })}
            </ul>
          </BlockSection>
        ) : null}
      </Suspense>

      {/* 5. Start here */}
      <Suspense>
        {startHere.length ? (
          <Section id="start-here" labelledBy="start-here-heading" tone="dark">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
              <SectionHeading
                headingId="start-here-heading"
                tone="dark"
                eyebrow="Start here"
                title="New to shipping? Read these in order."
                highlight={["in order"]}
                description="From packing your first box to selling online, each guide builds on the last."
              />
              <ol className="flex flex-col divide-y divide-white/10 border-y border-white/10">
                {startHere.map((p, i) => (
                  <li key={p.slug} className="group relative flex items-center gap-5 py-5">
                    <span aria-hidden className="font-mono text-sm text-gold-400 tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <Link
                        href={`/blog/${p.slug}`}
                        className="font-display text-lg font-semibold text-white outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-gold-400 md:text-xl"
                      >
                        {p.title}
                      </Link>
                      <span className="text-sm text-white/70">
                        {p.category} · {p.readMinutes} min read
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </Section>
        ) : null}
      </Suspense>

      {/* 6. Tools */}
      <Suspense>
        <FeatureGrid
          id="tools"
          tone="white"
          eyebrow="Put the guides to work"
          title="Tools that go with the reading."
          highlight={["go with the reading"]}
          columns={4}
          items={[
            {
              icon: Calculator,
              title: "Get a quote",
              body: "Enter your packed size and weight and compare services on your route.",
              href: "/ship",
            },
            {
              icon: MapPinned,
              title: "Track a parcel",
              body: "Follow every milestone with your JMS tracking ID.",
              href: "/track",
            },
            {
              icon: ScanSearch,
              title: "Check an item",
              body: "Test a description against our prohibited and restricted list.",
              href: "/legal/prohibited-items",
            },
            {
              icon: BookOpen,
              title: "How pricing works",
              body: "Every line of a JMS quote, explained.",
              href: "/pricing",
            },
          ]}
        />
      </Suspense>

      {/* 7. How we write */}
      <Suspense>
        <SplitFeature
          id="how-we-write"
          eyebrow="How we write our guides"
          title="Accurate to the platform. Honest about the rest."
          highlight={["Honest about the rest."]}
          body={
            <p>
              Our guides use the same numbers the JMS platform uses when you book and track. Where something depends on
              customs rules or law, we explain the idea and tell you who decides, instead of quoting figures that may
              change.
            </p>
          }
          bullets={[
            "Volumetric divisors, tracking stages and ID formats come straight from the platform.",
            "No invented prices, duty rates or delivery promises.",
            "Every guide is reviewed by the JMS team before it is published.",
            "Updated when our services or the rules change.",
          ]}
          image={{
            src: "/images/hero/warehouse-operations-in-golden-light.jpg",
            alt: "Rows of parcels on warehouse shelves",
          }}
          actions={[{ href: "/contact", label: "Suggest a topic" }]}
        />
      </Suspense>

      {/* 8. Newsletter */}
      <Suspense>
        <NewsletterSection />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection id="blog-faq" eyebrow="Questions" title="About our guides." highlight={["guides"]} faqs={FAQS} />
      </Suspense>

      {/* 10. CTA */}
      <CtaBand
        id="blog-cta"
        title="Read enough? Let's get it moving."
        highlight="Let's get it moving."
        body={
          <span className="inline-flex items-center gap-2">
            <ShieldCheck aria-hidden className="size-5 text-gold-400" />
            {brand.lines.reach}
          </span>
        }
        actions={[
          { href: "/ship", label: "Send a package" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}
