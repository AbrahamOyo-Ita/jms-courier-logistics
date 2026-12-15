import type { HelpArticle } from "@/lib/help/types";
import { ACCOUNT_ARTICLES } from "./account";
import { BUSINESS_ARTICLES } from "./business";
import { CUSTOMS_ARTICLES } from "./customs";
import { PARTNER_ARTICLES } from "./partners";
import { PAYMENTS_ARTICLES } from "./payments";
import { SHIPPING_ARTICLES } from "./shipping";
import { TRACKING_ARTICLES } from "./tracking";

export { HELP_CATEGORIES, getHelpCategory, helpCategoryName } from "./categories";

/**
 * Help-centre articles, in category order. Kept as typed data (ProseSection[]) so they
 * can move into the CMS `help_articles` table unchanged in Phase 5.
 */
export const HELP_ARTICLES: HelpArticle[] = [
  ...SHIPPING_ARTICLES,
  ...TRACKING_ARTICLES,
  ...PAYMENTS_ARTICLES,
  ...CUSTOMS_ARTICLES,
  ...BUSINESS_ARTICLES,
  ...PARTNER_ARTICLES,
  ...ACCOUNT_ARTICLES,
];
