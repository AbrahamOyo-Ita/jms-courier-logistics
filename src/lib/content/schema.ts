import { z } from "zod";

/**
 * Marketing CMS content. Rows come from Supabase (`hero_slides`, `partner_logos`, …)
 * or, until the CMS is populated, from the JSON seeds in `src/content/seed`.
 * Anything JMS has not supplied carries `placeholder: true` (CLAUDE.md §A5 rule 12).
 */

export const heroSlideSchema = z.object({
  id: z.string(),
  image: z.string(),
  alt: z.string().min(1),
  eyebrow: z.string(),
  headline: z.string(),
  sub: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  /** The photo is a labelled stand-in, not a licensed image. */
  placeholder: z.boolean(),
});
export type HeroSlide = z.infer<typeof heroSlideSchema>;

export const partnerLogoSchema = z.object({
  id: z.string(),
  name: z.string(),
  logoUrl: z.string().nullable(),
  href: z.string().nullable(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  placeholder: z.boolean(),
});
export type PartnerLogo = z.infer<typeof partnerLogoSchema>;

export const statSchema = z.object({
  id: z.string(),
  value: z.string(),
  label: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  placeholder: z.boolean(),
  /** Counts itself: the value JMS enters is a baseline, plus live platform activity. */
  autoSource: z.enum(["delivered_shipments"]).nullable().optional(),
});
export type Stat = z.infer<typeof statSchema>;

export const testimonialSchema = z.object({
  id: z.string(),
  quote: z.string(),
  author: z.string(),
  role: z.string().nullable(),
  location: z.string().nullable(),
  sortOrder: z.number().int(),
  /** Only approved, real reviews (shown with the customer's permission) go live. */
  isApproved: z.boolean(),
  placeholder: z.boolean(),
});
export type Testimonial = z.infer<typeof testimonialSchema>;

export const faqSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  category: z.string(),
  featured: z.boolean(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
});
export type Faq = z.infer<typeof faqSchema>;

export const blogPostCardSchema = z.object({
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  category: z.string(),
  coverImage: z.string(),
  coverAlt: z.string(),
  publishedAt: z.string(),
  readMinutes: z.number().int().positive(),
  /** Draft article written for the site launch; JMS must review it before it counts as published. */
  placeholder: z.boolean(),
});
export type BlogPostCard = z.infer<typeof blogPostCardSchema>;

export const milestoneSchema = z.object({
  id: z.string(),
  label: z.string(),
  title: z.string(),
  body: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  placeholder: z.boolean(),
});
export type Milestone = z.infer<typeof milestoneSchema>;

export const teamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  bio: z.string(),
  photo: z.string().nullable(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  placeholder: z.boolean(),
});
export type TeamMember = z.infer<typeof teamMemberSchema>;

export const jobOpeningSchema = z.object({
  slug: z.string(),
  title: z.string(),
  team: z.string(),
  location: z.string(),
  employmentType: z.string(),
  summary: z.string(),
  responsibilities: z.array(z.string()),
  requirements: z.array(z.string()),
  // Defaults keep openings readable on a database that does not have these columns yet.
  city: z.string().nullable().default(null),
  countryCode: z.string().nullable().default(null),
  workMode: z.enum(["on_site", "hybrid", "remote"]).default("on_site"),
  salary: z.string().nullable().default(null),
  benefits: z.array(z.string()).default([]),
  openings: z.number().int().default(1),
  closesAt: z.string().nullable().default(null),
  applyEmail: z.string().nullable().default(null),
  postedAt: z.string(),
  isActive: z.boolean(),
  placeholder: z.boolean(),
});
export type JobOpening = z.infer<typeof jobOpeningSchema>;
