import "server-only";

import { cache } from "react";
import { z } from "zod";

import {
  blogPostCardSchema,
  faqSchema,
  heroSlideSchema,
  jobOpeningSchema,
  milestoneSchema,
  partnerLogoSchema,
  teamMemberSchema,
  statSchema,
  testimonialSchema,
  type BlogPostCard,
  type Faq,
  type HeroSlide,
  type JobOpening,
  type Milestone,
  type PartnerLogo,
  type TeamMember,
  type Stat,
  type Testimonial,
} from "@/lib/content/schema";
import { showPlaceholders, visibleRows, withLiveCount, withSampleFigures } from "@/lib/content/visibility";
import { contentDb } from "@/server/content/public-db";
import blogSeed from "@/content/seed/blog-posts.json";
import faqSeed from "@/content/seed/faqs.json";
import heroSeed from "@/content/seed/hero-slides.json";
import jobSeed from "@/content/seed/job-openings.json";
import milestoneSeed from "@/content/seed/milestones.json";
import teamSeed from "@/content/seed/team.json";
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

const anonClient = contentDb;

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

/** Reviews, people, jobs, milestones and partners: only ever the real ones. */
const realRows = <T extends { placeholder: boolean }>(rows: T[]) => visibleRows(rows, false);

async function deliveredCount(): Promise<number | null> {
  const client = anonClient();
  if (!client) return null;
  try {
    const { data, error } = await client.rpc("delivered_shipment_count");
    return error || data === null ? null : Number(data);
  } catch {
    return null;
  }
}

/** Confirmed values for "[PLACEHOLDER: …]" tokens, set in /admin/placeholders. */
export const getPlaceholderValues = cache(async (): Promise<Record<string, string>> => {
  const client = anonClient();
  if (!client) return {};
  try {
    const { data, error } = await client.from("placeholder_values").select("token,value");
    if (error || !data) return {};
    return Object.fromEntries(data.map((r: { token: string; value: string }) => [r.token, r.value]));
  } catch {
    return {};
  }
});

export const getHeroSlides = cache(async (): Promise<HeroSlide[]> => {
  const rows = (await fromCms("hero_slides", heroSlideSchema, "sort_order", heroSeed)).filter((s) => s.isActive);
  // Slides are never dropped for a stand-in photo: the photo itself is labelled
  // "PHOTO PLACEHOLDER", and the hero cannot be empty. Tracked in docs/placeholders.md.
  return rows.sort((a, b) => a.sortOrder - b.sortOrder);
});

export const getPartnerLogos = cache(async (): Promise<PartnerLogo[]> =>
  realRows(await fromCms("partner_logos", partnerLogoSchema, "sort_order", logoSeed)).filter((l) => l.isActive),
);

export const getStats = cache(async (): Promise<Stat[]> => {
  const [rows, delivered] = await Promise.all([fromCms("stats", statSchema, "sort_order", statSeed), deliveredCount()]);
  const active = rows.filter((s) => s.isActive).map((s) => withLiveCount(s, delivered));
  return withSampleFigures(visibleRows(active, allow())).sort((a, b) => a.sortOrder - b.sortOrder);
});

export const getTestimonials = cache(async (): Promise<Testimonial[]> => {
  const rows = await fromCms("testimonials", testimonialSchema, "sort_order", testimonialSeed);
  return realRows(rows).filter((t) => t.isApproved);
});

export const getFaqs = cache(async (): Promise<Faq[]> =>
  (await fromCms("faqs", faqSchema, "sort_order", faqSeed)).filter((f) => f.isActive),
);

export const getLatestPosts = cache(async (limit = 3): Promise<BlogPostCard[]> => {
  const rows = visibleRows(await fromCms("blog_posts", blogPostCardSchema, "published_at", blogSeed), allow());
  return rows.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limit);
});

export const getMilestones = cache(async (): Promise<Milestone[]> =>
  realRows(await fromCms("milestones", milestoneSchema, "sort_order", milestoneSeed))
    .filter((m) => m.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder),
);

export const getTeam = cache(async (): Promise<TeamMember[]> =>
  realRows(await fromCms("team_members", teamMemberSchema, "sort_order", teamSeed))
    .filter((m) => m.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder),
);

const lagosToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

export const getJobOpenings = cache(async (): Promise<JobOpening[]> =>
  realRows(await fromCms("job_openings", jobOpeningSchema, "posted_at", jobSeed))
    // The database hides a job after its closing date; this covers a page kept from the day before.
    .filter((j) => j.isActive && (!j.closesAt || j.closesAt >= lagosToday()))
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
);

export type InsuranceOption = {
  id: string;
  name: string;
  premiumBps: number;
  maxCoverMinor: number;
  currency: "NGN" | "GHS";
};

/** Cover levels switched on in /admin/settings/insurance. Empty until JMS confirms its terms. */
export const getInsuranceOptions = cache(async (): Promise<InsuranceOption[]> => {
  const client = anonClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("insurance_options")
      .select("id,name,premium_bps,max_cover_minor,currency")
      .order("premium_bps");
    if (error || !data) return [];
    return data.map((o) => ({
      id: o.id,
      name: o.name,
      premiumBps: o.premium_bps,
      maxCoverMinor: Number(o.max_cover_minor),
      currency: o.currency,
    }));
  } catch {
    return [];
  }
});
