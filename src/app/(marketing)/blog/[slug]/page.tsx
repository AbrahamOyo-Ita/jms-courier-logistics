import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock } from "lucide-react";

import { getArticle } from "@/content/blog";
import { brand, siteUrl } from "@/lib/config/brand";
import { readingMinutes } from "@/lib/content/prose";
import { articleJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import { LongForm } from "@/components/marketing/page/long-form";
import { BlockSection, Callout, CtaBand, PlaceholderBadge } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { relatedPosts } from "@/components/marketing/editorial/blog-filter";
import { NewsletterSection } from "@/components/marketing/editorial/newsletter-section";
import { PostCard } from "@/components/marketing/editorial/post-card";
import { formatPostDate } from "@/components/marketing/editorial/post-date";
import { ShareButtons } from "@/components/marketing/editorial/share-buttons";
import { getBlogPosts } from "../_lib/posts";

export const revalidate = 300;
/** Article bodies live in code, so only slugs known at build time exist. */
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getBlogPosts()).map((p) => ({ slug: p.slug }));
}

async function load(slug: string) {
  const posts = await getBlogPosts();
  const post = posts.find((p) => p.slug === slug);
  const article = post ? getArticle(slug) : null;
  return post && article ? { post, article, posts } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return {};
  return pageMetadata({
    title: data.post.title,
    eyebrow: data.post.category,
    path: `/blog/${data.post.slug}`,
    description: data.post.excerpt,
    type: "article",
  });
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { post, article, posts } = data;
  const path = `/blog/${post.slug}`;
  const url = `${siteUrl()}${path}`;
  const minutes = readingMinutes(article.sections);
  const related = relatedPosts(post, posts, 3);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd
        data={articleJsonLd(siteUrl(), {
          title: post.title,
          description: post.excerpt,
          path,
          image: post.coverImage,
          publishedAt: post.publishedAt,
        })}
      />

      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Blog", href: "/blog" },
          { name: post.title, href: path },
        ]}
        eyebrow={post.category}
        title={post.title}
        description={post.excerpt}
        image={{ src: post.coverImage, alt: post.coverAlt }}
      >
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/85">
          <span className="inline-flex items-center gap-2">
            <CalendarDays aria-hidden className="size-4" />
            <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>
          </span>
          <span className="inline-flex items-center gap-2">
            <Clock aria-hidden className="size-4" />
            {minutes} min read
          </span>
          <span>By the {brand.shortName} team</span>
        </p>
      </PageHero>

      {/* 2. Draft notice */}
      {post.placeholder ? (
        <div className="mx-auto w-full max-w-[1440px] px-5 pt-10 md:px-10">
          <div className="max-w-4xl">
            <Callout title="Draft article" tone="warning">
              <PlaceholderBadge>[PLACEHOLDER: draft article, to be reviewed by JMS before publishing]</PlaceholderBadge>
            </Callout>
          </div>
        </div>
      ) : null}

      {/* 3. Article body with table of contents (one <section> per heading) */}
      <article aria-labelledby="page-title">
        <LongForm
          sections={article.sections}
          intro={
            <div className="flex flex-col gap-6">
              <p className="text-xl leading-relaxed text-slate-700">{article.intro}</p>
              <div className="rounded-[24px] border border-slate-100 bg-white p-6">
                <p className="font-display text-lg font-bold text-slate-900">Key takeaways</p>
                <ul className="mt-4 flex flex-col gap-3 text-base">
                  {article.takeaways.map((t) => (
                    <li key={t} className="flex gap-3">
                      <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-blue-600" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          }
          aside={
            <>
              <div className="rounded-[20px] border border-slate-100 bg-white p-5">
                <ShareButtons url={url} title={post.title} />
              </div>
              <div className="rounded-[20px] border border-slate-100 bg-white p-5 text-sm text-slate-600">
                <p className="font-semibold text-slate-900">{minutes} min read</p>
                <p className="mt-1">
                  {article.sections.length} sections · {post.category}
                </p>
                <Link
                  href="/blog"
                  className="mt-3 inline-flex items-center gap-1 font-medium text-blue-700 underline dark:text-highlight-offset-4 hover:underline"
                >
                  All guides
                  <ArrowUpRight aria-hidden className="size-4" />
                </Link>
              </div>
            </>
          }
        />
      </article>

      {/* 4. Tools */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="next-steps"
          tone="white"
          eyebrow="Next steps"
          title="Put this guide to work."
          highlight={["to work"]}
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
            {article.tools.map((t) => (
              <li
                key={t.href}
                className="group relative flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50 p-6 transition-shadow hover:shadow-soft"
              >
                <h3 className="font-display text-lg font-bold text-slate-900">
                  <Link
                    href={t.href}
                    className="outline-none after:absolute after:inset-0 after:rounded-[24px] focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
                  >
                    {t.label}
                  </Link>
                </h3>
                <p className="text-slate-600">{t.body}</p>
                <ArrowUpRight aria-hidden className="mt-auto size-5 text-blue-700" />
              </li>
            ))}
          </ul>
        </BlockSection>
      </Suspense>

      {/* 5. Related */}
      <Suspense>
        {related.length ? (
          <BlockSection id="related" eyebrow="Keep reading" title="Related guides." highlight={["Related"]}>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <li key={p.slug}>
                  <PostCard post={p} />
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" arrow className="w-fit">
              <Link href="/blog">All guides</Link>
            </Button>
          </BlockSection>
        ) : null}
      </Suspense>

      {/* 6. Newsletter */}
      <Suspense>
        <NewsletterSection />
      </Suspense>

      {/* 7. CTA */}
      <CtaBand
        id="article-cta"
        title="Ready to send? We'll get it there."
        highlight="We'll get it there."
        body={brand.lines.global}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/contact", label: "Talk to us" },
        ]}
      />
    </main>
  );
}
