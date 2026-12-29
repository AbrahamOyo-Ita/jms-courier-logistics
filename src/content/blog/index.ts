import type { BlogArticle } from "./types";
import { buyAndShipGuide } from "./buy-and-ship-guide";
import { ecommerceShippingTips } from "./ecommerce-shipping-tips";
import { howToPackAParcel } from "./how-to-pack-a-parcel";
import { howToTrackAParcel } from "./how-to-track-a-parcel";
import { shippingFromNigeriaToGhana } from "./shipping-from-nigeria-to-ghana";
import { volumetricWeightExplained } from "./volumetric-weight-explained";

export type { BlogArticle } from "./types";

/**
 * Article bodies by slug. A card in blog-posts.json (or the `blog_posts` table) only
 * becomes a page when it has a body here, so a CMS row without content never renders
 * an empty article.
 */
export const BLOG_ARTICLES: Record<string, BlogArticle> = Object.fromEntries(
  [
    howToPackAParcel,
    shippingFromNigeriaToGhana,
    volumetricWeightExplained,
    howToTrackAParcel,
    buyAndShipGuide,
    ecommerceShippingTips,
  ].map((a) => [a.slug, a]),
);

export function getArticle(slug: string): BlogArticle | null {
  return Object.hasOwn(BLOG_ARTICLES, slug) ? BLOG_ARTICLES[slug] : null;
}
