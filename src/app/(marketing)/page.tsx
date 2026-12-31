import { Suspense } from "react";
import type { Metadata } from "next";

import { brand, siteUrl } from "@/lib/config/brand";
import { transitWindowByTier, type NetworkSnapshot } from "@/lib/network/serviceability";
import { quoteFormOptions } from "@/lib/quotes/form-options";
import { localBusinessJsonLd, organizationJsonLd, webSiteJsonLd } from "@/lib/seo/json-ld";
import {
  getFaqs,
  getHeroSlides,
  getLatestPosts,
  getPartnerLogos,
  getStats,
  getTestimonials,
} from "@/server/content/repository";
import { getLiveMap, getNetwork, getOffices } from "@/server/network/repository";
import { JsonLd } from "@/components/seo/json-ld";
import { Section } from "@/components/marketing/section";
import { Part } from "@/components/marketing/page/part";
import { WhenNear } from "@/components/marketing/when-near";
import { CoverageSection } from "@/components/marketing/home/coverage-section";
import { HeroSlideshow } from "@/components/marketing/home/hero/hero-slideshow";
import { LogoMarquee, PromiseBand, Statement, ThreeWays } from "@/components/marketing/home/intro-sections";
import { HowItWorks, TierComparison, type TierWindow } from "@/components/marketing/home/process-sections";
import { QuickQuote } from "@/components/marketing/home/quick-quote";
import { ServicesIndex } from "@/components/marketing/home/services-index";
import { BusinessBand, BuyAndShip, InstallApp, TrackingShowcase } from "@/components/marketing/home/showcase-sections";
import {
  BlogCards,
  FaqPreview,
  FinalCta,
  PartnerCta,
  Testimonials,
  WhyJms,
} from "@/components/marketing/home/trust-sections";
import { seoText, withText } from "@/server/content/page-text";
import { getSocialLinks } from "@/server/content/settings";

/** CMS content is refreshed at most every 5 minutes; the page itself is static. */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = await seoText("home", {
    title: `${brand.name}: delivery in Nigeria and abroad`,
    description:
      "Send parcels and cargo by road, air and sea: across town, across Nigeria and abroad. Get an instant quote, book online and track every step.",
  });
  return {
    title: { absolute: title },
    description,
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
}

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

async function HomePage() {
  const [slides, logos, stats, testimonials, faqs, posts, net, offices, map, socials] = await Promise.all([
    getHeroSlides(),
    getPartnerLogos(),
    getStats(),
    getTestimonials(),
    getFaqs(),
    getLatestPosts(3),
    getNetwork(),
    getOffices(),
    getLiveMap(),
    getSocialLinks(),
  ]);
  const windows = transitWindowByTier(net);
  const url = siteUrl();

  return (
    <main id="main" tabIndex={-1} className="home-page outline-none">
      <JsonLd
        data={[
          organizationJsonLd(
            url,
            socials.map((s) => s.href),
          ),
          localBusinessJsonLd(url),
          webSiteJsonLd(url),
        ]}
      />

      {/* Each section below the hero sits in its own Suspense boundary: React hydrates
          dehydrated boundaries at a lower, time-sliced priority, so the static page no
          longer hydrates in one long blocking task (Lighthouse TBT). From the quote form down
          they wait until the reader is near (WhenNear). */}
      {/* 1 */}
      <HeroSlideshow slides={slides} />
      {/* 2 */}
      <Part first>
        <Statement model={map} />
      </Part>
      {/* 3 */}
      <Part>
        <LogoMarquee logos={logos} />
      </Part>
      {/* 4 */}
      <Part>
        <ThreeWays stat={stats[0]} model={map} />
      </Part>
      {/* 5 */}
      <WhenNear section="quote">
        <Section id="quote" labelledBy="quote-heading" tone="blue" className="scroll-mt-14 md:py-24 lg:pt-28">
          <Suspense>
            <QuickQuote
              options={quoteFormOptions(net)}
              intro={
                <div className="flex flex-col gap-6">
                  <h2 id="quote-heading" className="rise-in text-headline font-extrabold">
                    Price it, <span className="block">then book it.</span>
                  </h2>
                  <p className="max-w-[38ch] text-lg leading-relaxed text-white/85">
                    Choose two cities and a size. Prices appear here, worked out the same way as at checkout.
                  </p>
                </div>
              }
            />
          </Suspense>
        </Section>
      </WhenNear>
      {/* 6 */}
      <Part>
        <PromiseBand />
      </Part>
      {/* 7 */}
      <WhenNear section="services-heading">
        <Section labelledBy="services-heading" tone="dark" className="overflow-x-clip md:py-24 lg:pt-28 lg:pb-20">
          <Suspense>
            <ServicesIndex
              heading={
                <h2
                  id="services-heading"
                  className="rise-in max-w-[26ch] text-display font-extrabold tracking-[-0.035em] text-balance lg:text-[clamp(2rem,3.1vw,3.1rem)]"
                >
                  Everything you need to move goods and people.
                </h2>
              }
            />
          </Suspense>
        </Section>
      </WhenNear>
      {/* 8 */}
      <WhenNear section="how-heading">
        <HowItWorks />
      </WhenNear>
      {/* 9 */}
      <WhenNear section="tiers-heading">
        <TierComparison
          air={windows.get("air_express") ?? null}
          road={windows.get("road") ?? null}
          sea={windows.get("sea") ?? null}
          local={localWindow(net)}
        />
      </WhenNear>
      {/* 10 */}
      <WhenNear section="coverage-heading">
        <CoverageSection model={map} offices={offices} />
      </WhenNear>
      {/* 11 */}
      <WhenNear section="tracking-heading">
        <TrackingShowcase />
      </WhenNear>
      {/* 12 */}
      <WhenNear section="business-heading">
        <BusinessBand />
      </WhenNear>
      {/* 13 */}
      <WhenNear section="buyship-heading">
        <BuyAndShip />
      </WhenNear>
      {/* 14 */}
      <WhenNear section="install-heading">
        <InstallApp url={url} />
      </WhenNear>
      {/* 15 */}
      <WhenNear section="why-heading">
        <WhyJms />
      </WhenNear>
      {/* 16 */}
      <WhenNear section="testimonials-heading">
        <Testimonials items={testimonials} />
      </WhenNear>
      {/* 17 */}
      <WhenNear section="partner-heading">
        <PartnerCta />
      </WhenNear>
      {/* 18 */}
      <WhenNear section="faq-heading">
        <FaqPreview faqs={faqs} />
      </WhenNear>
      {/* 19 */}
      <WhenNear section="blog-heading">
        <BlogCards posts={posts} />
      </WhenNear>
      {/* 20 */}
      <WhenNear section="final-cta-heading">
        <FinalCta />
      </WhenNear>
    </main>
  );
}

export default withText("home", HomePage);
