import "server-only";

import { cache } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import {
  blogPostCardSchema,
  faqSchema,
  heroSlideSchema,
  partnerLogoSchema,
  statSchema,
  testimonialSchema,
  type BlogPostCard,
  type Faq,
  type HeroSlide,
  type PartnerLogo,
  type Stat,
  type Testimonial,
} from "@/lib/content/schema";
import { showPlaceholders, visibleRows } from "@/lib/content/visibility";
import { supabaseEnv } from "@/lib/supabase/env";
import blogSeed from "@/content/seed/blog-posts.json";
import faqSeed from "@/content/seed/faqs.json";
import heroSeed from "@/content/seed/hero-slides.json";
import logoSeed from "@/content/seed/partner-logos.json";
import statSeed from "@/content/seed/stats.json";
import testimonialSeed from "@/content/seed/testimonials.json";

/**
 * Public marketing content. Reads the CMS tables with the anon key and no cookies, so
 * marketing pages stay statically rendered (ISR). RLS only exposes active rows. When
 * Supabase is not configured, or a table is empty or unreachable, the JSON seeds are
 * used so the site still builds; seed rows that are placeholders are hidden in
 * production (see `showPlaceholders`).
 */

let anon: SupabaseClient | null | undefined;
function anonClient(): SupabaseClient | null {
  if (anon !== undefined) return anon;
  const env = supabaseEnv();
  anon = env ? createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return anon;
}

/** snake_case row keys → camelCase, so rows parse with the same schemas as the seeds. */
function camel(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v]),
  );
}

async function fromCms<T>(table: string, schema: z.ZodType<T>, order: string, seed: unknown): Promise<T[]> {
  const fallback = z.array(schema).parse(seed);
  const client = anonClient();
  if (!client) return fallback;
  try {
    const { data, error } = await client.from(table).select("*").order(order);
    if (error || !data || data.length === 0) return fallback;
    const parsed = z.array(schema).safeParse(data.map(camel));
    if (!parsed.success) {
      console.error(
        JSON.stringify({
          level: "error",
          msg: "cms_row_shape_mismatch",
          table,
          issues: parsed.error.issues.slice(0, 3),
        }),
      );
      return fallback;
    }
    return parsed.data;
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "cms_unreachable", table, err: String(err) }));
    return fallback;
  }
}

const allow = () => showPlaceholders();

export const getHeroSlides = cache(async (): Promise<HeroSlide[]> => {
  const rows = (await fromCms("hero_slides", heroSlideSchema, "sort_order", heroSeed)).filter((s) => s.isActive);
  // Slides are never dropped for a stand-in photo: the photo itself is labelled
  // "PHOTO PLACEHOLDER", and the hero cannot be empty. Tracked in docs/placeholders.md.
  return rows.sort((a, b) => a.sortOrder - b.sortOrder);
});

export const getPartnerLogos = cache(async (): Promise<PartnerLogo[]> =>
  visibleRows(
    (await fromCms("partner_logos", partnerLogoSchema, "sort_order", logoSeed)).filter((l) => l.isActive),
    allow(),
  ),
);

export const getStats = cache(async (): Promise<Stat[]> =>
  visibleRows(
    (await fromCms("stats", statSchema, "sort_order", statSeed)).filter((s) => s.isActive),
    allow(),
  ),
);

export const getTestimonials = cache(async (): Promise<Testimonial[]> => {
  const rows = await fromCms("testimonials", testimonialSchema, "sort_order", testimonialSeed);
  return visibleRows(rows, allow()).filter((t) => t.isApproved || t.placeholder);
});

export const getFaqs = cache(async (): Promise<Faq[]> =>
  (await fromCms("faqs", faqSchema, "sort_order", faqSeed)).filter((f) => f.isActive),
);

export const getLatestPosts = cache(async (limit = 3): Promise<BlogPostCard[]> => {
  const rows = visibleRows(await fromCms("blog_posts", blogPostCardSchema, "published_at", blogSeed), allow());
  return rows.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limit);
});
