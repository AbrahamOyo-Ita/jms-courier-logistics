import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock } from "lucide-react";

import { getArticle } from "@/content/blog";
import { brand, siteUrl } from "@/lib/config/brand";
import { readingMinutes } from "@/lib/content/prose";
import { articleJsonLd } from "@/lib/seo/json-ld";
import { Part } from "@/components/marketing/page/part";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import { LongForm } from "@/components/marketing/page/long-form";
import { BlockSection, CtaBand } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { relatedPosts } from "@/components/marketing/editorial/blog-filter";
import { NewsletterSection } from "@/components/marketing/editorial/newsletter-section";
import { PostCard } from "@/components/marketing/editorial/post-card";
import { formatPostDate } from "@/components/marketing/editorial/post-date";
import { ShareButtons } from "@/components/marketing/editorial/share-buttons";
import { getBlogPosts } from "../_lib/posts";
import { pageSeo, withText } from "@/server/content/page-text";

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
  return pageSeo(`blog/${data.post.slug}`, {
    title: data.post.title,
    eyebrow: data.post.category,
    path: `/blog/${data.post.slug}`,
    description: data.post.excerpt,
    type: "article",
  });
}

async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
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

      {/* 3. Article body with table of contents (one <section> per heading) */}
      <article aria-labelledby="page-title">
        <LongForm
          sections={article.sections}
          intro={
            <div className="flex flex-col gap-6">
              <p className="text-xl leading-relaxed text-slate-700">{article.intro}</p>
              <div className="border-t border-slate-900/20 pt-6">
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
              <div className="rounded-2xl border border-slate-900/15 bg-white p-5">
                <ShareButtons url={url} title={post.title} />
              </div>
              <div className="rounded-2xl border border-slate-900/15 bg-white p-5 text-sm text-slate-600">
                <p className="font-semibold text-slate-900">{minutes} min read</p>
                <p className="mt-1">
                  {article.sections.length} sections · {post.category}
                </p>
                <Link
                  href="/blog"
                  className="mt-3 inline-flex items-center gap-1 font-medium text-blue-700 underline transition-colors hover:text-slate-900"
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
      <Part first>
        <BlockSection id="next-steps" tone="white" label="Next steps" title="Put this guide to work.">
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 md:grid-cols-3">
            {article.tools.map((t) => (
              <li
                key={t.href}
                className="group relative flex flex-col gap-3 border-t border-slate-900/20 pt-6 transition-shadow hover:shadow-soft"
              >
                <h3 className="font-display text-lg font-bold text-slate-900">
                  <Link
                    href={t.href}
                    className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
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
      </Part>

      {/* 5. Related */}
      <Part>
        {related.length ? (
          <BlockSection id="related" label="Keep reading" title="Related guides.">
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
      </Part>

      {/* 6. Newsletter */}
      <Part>
        <NewsletterSection />
      </Part>

      {/* 7. CTA */}
      <CtaBand
        id="article-cta"
        title="Ready to send? We'll get it there."
        body={brand.lines.global}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/contact", label: "Talk to us" },
        ]}
      />
    </main>
  );
}

export default withText(async ({ params }) => ["blog/article", `blog/${(await params).slug}`], BlogArticlePage);
