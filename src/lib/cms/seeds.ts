/** Launch content for each CMS table, shown until the table has rows. */
import blogSeed from "@/content/seed/blog-posts.json";
import faqSeed from "@/content/seed/faqs.json";
import heroSeed from "@/content/seed/hero-slides.json";
import jobSeed from "@/content/seed/job-openings.json";
import milestoneSeed from "@/content/seed/milestones.json";
import logoSeed from "@/content/seed/partner-logos.json";
import statSeed from "@/content/seed/stats.json";
import teamSeed from "@/content/seed/team.json";
import testimonialSeed from "@/content/seed/testimonials.json";
import { PROHIBITED_ITEMS_SEED } from "@/lib/screening/prohibited-items";

export const CMS_SEEDS: Record<string, unknown[]> = {
  hero_slides: heroSeed,
  testimonials: testimonialSeed,
  stats: statSeed,
  partner_logos: logoSeed,
  faqs: faqSeed,
  job_openings: jobSeed,
  milestones: milestoneSeed,
  team_members: teamSeed,
  blog_posts: blogSeed,
  prohibited_items: PROHIBITED_ITEMS_SEED,
};
