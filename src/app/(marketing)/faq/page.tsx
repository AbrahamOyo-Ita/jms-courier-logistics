import { Suspense } from "react";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { faqPageJsonLd } from "@/lib/seo/json-ld";
import { getFaqs } from "@/server/content/repository";
import { HELP_CATEGORIES, popularArticles } from "@/lib/help/articles";
import { faqAnchor, groupFaqs } from "@/lib/help/faq-groups";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import { BlockSection, CtaBand, FeatureGrid } from "@/components/marketing/page/blocks";
import { FaqBrowser, type FaqBrowserGroup } from "@/components/marketing/help/faq-browser";
import { ArticleList } from "@/components/marketing/help/article-list";
import { ContactOptions } from "@/components/marketing/help/contact-options";
import { HELP_CATEGORY_ICONS } from "@/components/marketing/help/category-icons";
import { stripPlaceholders } from "@/components/marketing/help/rich-text";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Frequently asked questions",
  eyebrow: "FAQ",
  path: "/faq",
  description:
    "Straight answers about shipping, tracking, pricing, payments, customs, claims, business accounts, riders and partners, and the JMS app.",
});

export default async function FaqPage() {
  const faqs = await getFaqs();
  const groups: FaqBrowserGroup[] = groupFaqs(faqs).map(({ group, faqs: rows }) => ({
    key: group.key,
    label: group.label,
    helpHref: `/support/${group.helpCategory}`,
    faqs: rows.map((f) => ({
      id: f.id,
      anchor: faqAnchor(f.id),
      question: f.question,
      answer: f.answer,
      category: f.category,
    })),
  }));

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd data={faqPageJsonLd(faqs.map((f) => ({ question: f.question, answer: stripPlaceholders(f.answer) })))} />

      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[{ name: "FAQ", href: "/faq" }]}
        eyebrow="FAQ"
        title="Questions? We've got straight answers."
        highlight={["straight answers."]}
        description="Everything people ask us about sending, tracking and paying, in one place. Search below or jump to a topic."
        image={{
          src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
          alt: "A delivery route shown on a smartphone map",
        }}
        actions={[
          { href: "/support", label: "Visit the help centre" },
          { href: "/contact", label: "Contact support" },
        ]}
      />

      {/* 2. Search, then one section per topic */}
      {groups.length ? (
        <FaqBrowser groups={groups} />
      ) : (
        <BlockSection id="faq-empty" title="No questions published yet." eyebrow="FAQ">
          <p className="text-slate-600">Our team is adding answers. In the meantime, contact support.</p>
        </BlockSection>
      )}

      {/* 3. Popular guides */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="guides"
          tone="white"
          eyebrow="Step-by-step guides"
          title="Need more detail? Read the guides."
          highlight={["Read the guides."]}
        >
          <ArticleList articles={popularArticles().slice(0, 6)} />
        </BlockSection>
      </Suspense>

      {/* 4. Help categories */}
      <Suspense>
        <FeatureGrid
          id="help-topics"
          eyebrow="Help centre"
          title="Browse help by topic."
          highlight={["by topic"]}
          columns={4}
          items={HELP_CATEGORIES.map((c) => ({
            icon: HELP_CATEGORY_ICONS[c.slug],
            title: c.name,
            body: c.description,
            href: `/support/${c.slug}`,
          }))}
        />
      </Suspense>

      {/* 5. Contact */}
      <Suspense>
        <ContactOptions tone="white" title="Didn't find it? Talk to a real person." />
      </Suspense>

      {/* 6. CTA */}
      <CtaBand
        id="faq-cta"
        title="Ready to send? See your price first."
        highlight="See your price first."
        body="Every service on your route, with an itemised price and transit time, before you pay."
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}
