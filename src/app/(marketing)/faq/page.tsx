import { faqPageJsonLd } from "@/lib/seo/json-ld";
import { getFaqs } from "@/server/content/repository";
import { HELP_CATEGORIES, popularArticles } from "@/lib/help/articles";
import { faqAnchor, groupFaqs } from "@/lib/help/faq-groups";
import { Part } from "@/components/marketing/page/part";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import { BlockSection, CtaBand, FeatureGrid } from "@/components/marketing/page/blocks";
import { FaqBrowser, type FaqBrowserGroup } from "@/components/marketing/help/faq-browser";
import { ArticleList } from "@/components/marketing/help/article-list";
import { ContactOptions } from "@/components/marketing/help/contact-options";
import { HELP_CATEGORY_ICONS } from "@/components/marketing/help/category-icons";
import { stripPlaceholders } from "@/components/marketing/help/rich-text";
import { pageSeo, withText } from "@/server/content/page-text";

export const revalidate = 300;

export const generateMetadata = () =>
  pageSeo("faq", {
    title: "FAQ: shipping, tracking, prices and customs",
    eyebrow: "FAQ",
    path: "/faq",
    description:
      "Straight answers about shipping, tracking, pricing, payments, customs, claims, business accounts, riders and partners, and the JMS app.",
  });

async function FaqPage() {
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
        title="Questions? We've got straight answers."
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
        <BlockSection id="faq-empty" title="No questions published yet." label="FAQ">
          <p className="text-slate-600">Our team is adding answers. In the meantime, contact support.</p>
        </BlockSection>
      )}

      {/* 3. Popular guides */}
      <Part first>
        <BlockSection id="guides" tone="white" label="Step-by-step guides" title="Need more detail? Read the guides.">
          <ArticleList articles={popularArticles().slice(0, 6)} />
        </BlockSection>
      </Part>

      {/* 4. Help categories */}
      <Part>
        <FeatureGrid
          id="help-topics"
          label="Help centre"
          title="Browse help by topic."
          columns={4}
          items={HELP_CATEGORIES.map((c) => ({
            icon: HELP_CATEGORY_ICONS[c.slug],
            title: c.name,
            body: c.description,
            href: `/support/${c.slug}`,
          }))}
        />
      </Part>

      {/* 5. Contact */}
      <Part>
        <ContactOptions tone="white" title="Didn't find it? Talk to a real person." />
      </Part>

      {/* 6. CTA */}
      <CtaBand
        id="faq-cta"
        title="Ready to send? See your price first."
        body="Every service on your route, with an itemised price and transit time, before you pay."
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}

export default withText("faq", FaqPage);
