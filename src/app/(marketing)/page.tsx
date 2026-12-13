import type { Metadata } from "next";

import { brand, siteUrl } from "@/lib/config/brand";
import { showPlaceholders } from "@/lib/content/visibility";
import { socialLinks } from "@/lib/marketing/site-map";
import { transitWindowByTier, type NetworkSnapshot } from "@/lib/network/serviceability";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { localBusinessJsonLd, organizationJsonLd } from "@/lib/seo/json-ld";
import {
  getFaqs,
  getHeroSlides,
  getLatestPosts,
  getPartnerLogos,
  getStats,
  getTestimonials,
} from "@/server/content/repository";
import { qrSvg } from "@/server/content/qr";
import { getCorridors, getNetwork, getOffices } from "@/server/network/repository";
import { SectionHeading } from "@/components/ui/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { Section } from "@/components/marketing/section";
import { CoverageSection } from "@/components/marketing/home/coverage-section";
import { HeroSlideshow } from "@/components/marketing/home/hero/hero-slideshow";
import { LogoMarquee, MarqueeBand, ProofRow, Statement } from "@/components/marketing/home/intro-sections";
import { HowItWorks, TierComparison, type TierWindow } from "@/components/marketing/home/process-sections";
import { QuickQuote } from "@/components/marketing/home/quick-quote";
import { ServicesCarousel } from "@/components/marketing/home/services-carousel";
import { BusinessBand, BuyAndShip, InstallApp, TrackingShowcase } from "@/components/marketing/home/showcase-sections";
import {
  BlogCards,
  FaqPreview,
  FinalCta,
  PartnerCta,
  Testimonials,
  WhyJms,
} from "@/components/marketing/home/trust-sections";

/** CMS content is refreshed at most every 5 minutes; the page itself is static. */
export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: `${brand.name} | ${brand.tagline}` },
  description:
    "Courier and logistics from Calabar: local delivery, nationwide parcel delivery across Nigeria, and international shipping. Get an instant quote and track every step.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    title: `${brand.name}: ${brand.tagline}`,
    description: brand.lines.reach,
    siteName: brand.name,
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image" },
};

/** Local delivery window: routes that start and end in the same city. */
function localWindow(net: NetworkSnapshot): TierWindow {
  const local = net.routes.filter((r) => r.isActive && r.originCityId === r.destinationCityId);
  if (local.length === 0) return null;
  return {
    min: Math.min(...local.map((r) => r.transitDaysMin)),
    max: Math.max(...local.map((r) => r.transitDaysMax)),
    placeholder: local.some((r) => r.placeholder),
  };
}

export default async function HomePage() {
  const [slides, logos, stats, testimonials, faqs, posts, net, offices, corridors] = await Promise.all([
    getHeroSlides(),
    getPartnerLogos(),
    getStats(),
    getTestimonials(),
    getFaqs(),
    getLatestPosts(3),
    getNetwork(),
    getOffices(),
    getCorridors(),
  ]);
  const placeholders = showPlaceholders();
  const windows = transitWindowByTier(net);
  const url = siteUrl();

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd
        data={[
          organizationJsonLd(
            url,
            socialLinks().map((s) => s.href),
          ),
          localBusinessJsonLd(url),
        ]}
      />

      {/* 1 */}
      <HeroSlideshow slides={slides} showPlaceholderLabel={placeholders} />
      {/* 2 */}
      <LogoMarquee logos={logos} />
      {/* 3 */}
      <Statement />
      {/* 4 */}
      <ProofRow stat={stats[0]} showPlaceholderLabel={placeholders} />
      {/* 5 */}
      <Section id="quote" labelledBy="quote-heading" tone="white" className="scroll-mt-28">
        <div className="flex flex-col gap-10">
          <div id="quote-heading">
            <SectionHeading
              eyebrow="Quick quote"
              title="Price it, then book it."
              highlight={["book it"]}
              description="Only routes we serve today are listed, and every price comes from the same pricing engine used at checkout."
            />
          </div>
          <QuickQuote options={quoteFormOptions(net)} />
        </div>
      </Section>
      {/* 6 */}
      <MarqueeBand />
      {/* 7 */}
      <Section labelledBy="services-heading" tone="dark">
        <div className="flex flex-col gap-4">
          <div id="services-heading">
            <SectionHeading
              tone="dark"
              eyebrow="Our services"
              title="Everything you need to move goods."
              highlight={["move goods"]}
            />
          </div>
          <ServicesCarousel showPlaceholderLabel={placeholders} />
        </div>
      </Section>
      {/* 8 */}
      <HowItWorks />
      {/* 9 */}
      <TierComparison
        air={windows.get("air_express") ?? null}
        road={windows.get("road") ?? null}
        sea={windows.get("sea") ?? null}
        local={localWindow(net)}
      />
      {/* 10 */}
      <CoverageSection net={net} offices={offices} corridors={corridors} showPlaceholderLabel={placeholders} />
      {/* 11 */}
      <TrackingShowcase />
      {/* 12 */}
      <BusinessBand />
      {/* 13 */}
      <BuyAndShip />
      {/* 14 */}
      <InstallApp qrSvg={qrSvg(url)} siteUrl={url} />
      {/* 15 */}
      <WhyJms />
      {/* 16 */}
      <Testimonials items={testimonials} />
      {/* 17 */}
      <PartnerCta />
      {/* 18 */}
      <FaqPreview faqs={faqs} />
      {/* 19 */}
      <BlogCards posts={posts} />
      {/* 20 */}
      <FinalCta />
    </main>
  );
}
