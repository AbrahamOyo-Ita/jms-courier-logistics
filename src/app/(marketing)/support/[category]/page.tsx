import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList, LifeBuoy, ShieldCheck } from "lucide-react";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { getFaqs } from "@/server/content/repository";
import { articlesInCategory, HELP_CATEGORIES } from "@/lib/help/articles";
import { faqGroupFor, FAQ_GROUPS } from "@/lib/help/faq-groups";
import type { HelpCategory } from "@/lib/help/types";
import { getHelpCategory } from "@/content/help";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import { BlockSection, ChecklistColumns, CtaBand, FaqSection, FeatureGrid } from "@/components/marketing/page/blocks";
import { ArticleList } from "@/components/marketing/help/article-list";
import { ContactOptions } from "@/components/marketing/help/contact-options";
import { HELP_CATEGORY_ICONS } from "@/components/marketing/help/category-icons";
import { HELP_CATEGORY_IMAGES, HELP_CATEGORY_LINKS } from "@/components/marketing/help/category-media";
import { stripPlaceholders } from "@/components/marketing/help/rich-text";

export const revalidate = 300;
export const dynamicParams = false;

type Params = { category: string };

export function generateStaticParams(): Params[] {
  return HELP_CATEGORIES.map((c) => ({ category: c.slug }));
}

function load(slug: string): HelpCategory {
  const category = getHelpCategory(slug);
  if (!category) notFound();
  return category;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { category } = await params;
  const c = getHelpCategory(category);
  if (!c) return {};
  return pageMetadata({
    title: `${c.name} help`,
    eyebrow: "Help centre",
    path: `/support/${c.slug}`,
    description: `${c.description} Guides and answers from the JMS help centre.`,
  });
}

export default async function HelpCategoryPage({ params }: { params: Promise<Params> }) {
  const category = load((await params).category);
  const faqs = await getFaqs();
  const articles = articlesInCategory(category.slug);
  const groupKeys = FAQ_GROUPS.filter((g) => g.helpCategory === category.slug).map((g) => g.key);
  const related = faqs.filter((f) => groupKeys.includes(faqGroupFor(f.category).key)).slice(0, 6);
  const others = HELP_CATEGORIES.filter((c) => c.slug !== category.slug);
  const Icon = HELP_CATEGORY_ICONS[category.slug];

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Help centre", href: "/support" },
          { name: category.name, href: `/support/${category.slug}` },
        ]}
        eyebrow="Help centre"
        title={`${category.name} help`}
        highlight={["help"]}
        description={category.description}
        image={HELP_CATEGORY_IMAGES[category.slug]}
        actions={[
          { href: "/support", label: "Search the help centre" },
          { href: "/contact", label: "Contact support" },
        ]}
      />

      {/* 2. Articles */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="articles"
          tone="white"
          eyebrow={`${articles.length} articles`}
          title={`Guides on ${category.name.toLowerCase()}.`}
          highlight={[category.name.toLowerCase()]}
        >
          {articles.length ? (
            <ArticleList articles={articles} showCategory={false} />
          ) : (
            <div className="flex flex-col items-start gap-2 rounded-[24px] border border-dashed border-slate-400/60 p-8">
              <Icon aria-hidden className="size-7 text-blue-700" />
              <p className="font-semibold text-slate-900">No articles in this category yet.</p>
              <p className="text-slate-600">
                Try the{" "}
                <Link href="/faq" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                  FAQ
                </Link>{" "}
                or contact support.
              </p>
            </div>
          )}
        </BlockSection>
      </Suspense>

      {/* 3. Quick answers */}
      <Suspense>
        <FaqSection
          id="category-faq"
          tone="light"
          eyebrow="Quick answers"
          title={`${category.name} questions.`}
          highlight={["questions"]}
          jsonLd={false}
          moreHref={groupKeys[0] ? `/faq#faq-group-${groupKeys[0]}` : "/faq"}
          faqs={related.map((f) => ({ question: f.question, answer: stripPlaceholders(f.answer) }))}
        />
      </Suspense>

      {/* 4. Useful tools */}
      <Suspense>
        <FeatureGrid
          id="tools"
          tone="dark"
          eyebrow="Useful links"
          title="Pages that help with this."
          highlight={["help with this"]}
          items={HELP_CATEGORY_LINKS[category.slug].map((l) => ({ ...l, icon: Icon }))}
        />
      </Suspense>

      {/* 5. Before you contact us */}
      <Suspense>
        <ChecklistColumns
          id="before-contact"
          eyebrow="Get help faster"
          title="Before you contact us."
          highlight={["contact us"]}
          columns={[
            {
              title: "Have these ready",
              items: [
                "Your tracking ID, like JMS-NG-GH-000125",
                "The phone number or email used to book",
                "Your payment reference for billing questions",
              ],
            },
            {
              title: "Try these first",
              items: [
                "Search the help centre for your question",
                "Check the latest tracking event and what it means",
                "Look for a message from JMS by SMS or email",
              ],
            },
            {
              title: "For damage or loss",
              items: [
                "Take photos of the parcel and packaging",
                "Keep the packaging until the claim is decided",
                "Have proof of the item's value",
              ],
            },
          ]}
        />
      </Suspense>

      {/* 6. Other categories */}
      <Suspense>
        <FeatureGrid
          id="other-categories"
          tone="white"
          eyebrow="More topics"
          title="Browse other categories."
          highlight={["other categories"]}
          items={others.map((c) => ({
            icon: HELP_CATEGORY_ICONS[c.slug],
            title: c.name,
            body: c.description,
            href: `/support/${c.slug}`,
          }))}
        />
      </Suspense>

      {/* 7. Contact options */}
      <Suspense>
        <ContactOptions />
      </Suspense>

      {/* 8. Trust note */}
      <Suspense>
        <FeatureGrid
          id="our-promise"
          eyebrow="Our promise"
          title="Honest answers, every time."
          highlight={["every time"]}
          items={[
            {
              icon: LifeBuoy,
              title: "Real people",
              body: "Support is answered by the JMS team, who see the same tracking history you do.",
            },
            {
              icon: ClipboardList,
              title: "Nothing hidden",
              body: "Tracking events are never edited or deleted. Corrections are added with a reason.",
            },
            {
              icon: ShieldCheck,
              title: "Your data, protected",
              body: "We will never ask for your password or one-time codes.",
            },
          ]}
        />
      </Suspense>

      {/* 9. CTA */}
      <CtaBand
        id="category-cta"
        title="Can't find what you need? Ask us."
        highlight="Ask us."
        body="Search every article and FAQ, or send the details to our support team."
        actions={[
          { href: "/support", label: "Search the help centre" },
          { href: "/contact", label: "Contact support" },
        ]}
      />
    </main>
  );
}
