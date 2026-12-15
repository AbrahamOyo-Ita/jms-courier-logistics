import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";

import { cn } from "@/lib/utils";
import type { BlogPostCard } from "@/lib/content/schema";
import { Badge } from "@/components/ui/badge";
import { formatPostDate } from "./post-date";

/** Blog card. The whole card is clickable through the title link's ::after overlay. */
export function PostCard({
  post,
  as: Heading = "h3",
  featured = false,
  priority = false,
}: {
  post: BlogPostCard;
  as?: "h2" | "h3";
  featured?: boolean;
  priority?: boolean;
}) {
  return (
    <article
      className={cn(
        "group relative flex h-full overflow-hidden rounded-[28px] border border-slate-100 bg-white transition-shadow hover:shadow-soft",
        featured ? "flex-col lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "flex-col",
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden",
          featured ? "aspect-[16/10] lg:aspect-auto lg:min-h-[420px]" : "aspect-[16/10]",
        )}
      >
        <Image
          src={post.coverImage}
          alt={post.coverAlt}
          fill
          priority={priority}
          quality={72}
          sizes={
            featured ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          }
          className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {post.placeholder ? (
          <Badge variant="placeholder" className="absolute top-3 left-3">
            [PLACEHOLDER: draft article, JMS review]
          </Badge>
        ) : null}
      </div>
      <div className={cn("flex flex-1 flex-col gap-3", featured ? "p-6 md:p-10" : "p-6")}>
        <p className="text-xs font-semibold tracking-[0.12em] text-blue-700 uppercase">{post.category}</p>
        <Heading
          className={cn(
            "font-display font-bold text-balance text-slate-900",
            featured ? "text-2xl md:text-4xl" : "text-xl",
          )}
        >
          <Link
            href={`/blog/${post.slug}`}
            className="outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
          >
            {post.title}
          </Link>
        </Heading>
        <p className={cn("text-slate-600", featured && "text-lg leading-relaxed")}>{post.excerpt}</p>
        <p className="mt-auto flex items-center justify-between gap-3 pt-2 text-sm text-slate-600">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-3.5" />
              {post.readMinutes} min read
            </span>
          </span>
          <ArrowUpRight
            aria-hidden
            className="size-5 shrink-0 text-blue-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </p>
      </div>
    </article>
  );
}
