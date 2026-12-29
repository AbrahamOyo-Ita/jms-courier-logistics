import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Clock } from "lucide-react";

import { siteUrl } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { articleJsonLd } from "@/lib/seo/json-ld";
import { readingMinutes } from "@/lib/content/prose";
import {
  articleDescription,
  articleHref,
  getHelpArticle,
  HELP_ARTICLES,
  HELP_CATEGORIES,
  relatedArticles,
} from "@/lib/help/articles";
import type { HelpArticle } from "@/lib/help/types";
import { getHelpCategory } from "@/content/help";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import { LongForm } from "@/components/marketing/page/long-form";
import { BlockSection, CtaBand, FeatureGrid } from "@/components/marketing/page/blocks";
import { HELP_CATEGORY_ICONS } from "@/components/marketing/help/category-icons";
import { ArticleList } from "@/components/marketing/help/article-list";
import { ContactOptions } from "@/components/marketing/help/contact-options";
import { HELP_CATEGORY_IMAGES } from "@/components/marketing/help/category-media";

export const dynamicParams = false;

type Params = { category: string; slug: string };

export function generateStaticParams(): Params[] {
  return HELP_ARTICLES.map((a) => ({ category: a.category, slug: a.slug }));
}

function load({ category, slug }: Params): HelpArticle {
  const article = getHelpArticle(category, slug);
  if (!article) notFound();
  return article;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  const a = getHelpArticle(p.category, p.slug);
  if (!a) return {};
  return pageMetadata({
    title: a.title,
    eyebrow: `Help: ${getHelpCategory(a.category)?.name ?? "Support"}`,
    path: articleHref(a),
    description: articleDescription(a),
    type: "article",
  });
}

const dateFormat = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" });

export default async function HelpArticlePage({ params }: { params: Promise<Params> }) {
  const article = load(await params);
  const category = getHelpCategory(article.category)!;
  const image = HELP_CATEGORY_IMAGES[article.category];
  const related = relatedArticles(article, 3);
  const minutes = readingMinutes(article.sections);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd
        data={articleJsonLd(siteUrl(), {
          title: article.title,
          description: articleDescription(article),
          path: articleHref(article),
          image: image.src,
          publishedAt: article.updatedAt,
        })}
      />

      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Help centre", href: "/support" },
          { name: category.name, href: `/support/${category.slug}` },
          { name: article.title, href: articleHref(article) },
        ]}
        eyebrow={category.name}
        title={article.title}
        description={article.excerpt}
        image={image}
      >
        <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
          <span className="flex items-center gap-1.5">
            <Clock aria-hidden className="size-4" />
            {minutes} min read
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays aria-hidden className="size-4" />
            Updated <time dateTime={article.updatedAt}>{dateFormat.format(new Date(article.updatedAt))}</time>
          </span>
        </p>
      </PageHero>

      {/* 2. Article body (each prose section is its own section with a heading) */}
      <LongForm
        sections={article.sections}
        aside={
          <div className="flex flex-col gap-2 rounded-[20px] border border-slate-100 bg-white p-5 text-sm">
            <p className="font-semibold text-slate-900">Need more help?</p>
            <p className="text-slate-600">Our support team can see your shipment&apos;s full history.</p>
            <Link href="/contact" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
              Contact support
            </Link>
            <Link
              href={`/support/${category.slug}`}
              className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4"
            >
              More {category.name.toLowerCase()} articles
            </Link>
          </div>
        }
      />

      {/* 3. Related articles */}
      <Suspense fallback={<BelowFold />}>
        {related.length ? (
          <BlockSection
            id="related"
            tone="white"
            eyebrow="Related articles"
            title="Keep reading."
            highlight={["reading"]}
          >
            <ArticleList articles={related} />
          </BlockSection>
        ) : null}
      </Suspense>

      {/* 4. Browse categories */}
      <Suspense>
        <FeatureGrid
          id="categories"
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

      {/* 5. Contact options */}
      <Suspense>
        <ContactOptions title="Still need help? Talk to a real person." />
      </Suspense>

      {/* 6. CTA */}
      <CtaBand
        id="article-cta"
        title="Ready to send something? We'll get it there."
        highlight="We'll get it there."
        body="Get an itemised quote for your route before you book."
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}
