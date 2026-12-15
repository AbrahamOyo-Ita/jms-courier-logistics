import type { HelpCategory, HelpCategorySlug } from "@/lib/help/types";

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    slug: "shipping",
    name: "Shipping",
    description: "Quotes, booking, pickup or drop-off, packaging and what you can send.",
  },
  {
    slug: "tracking",
    name: "Tracking",
    description: "Tracking IDs, the eight delivery stages, exceptions and delivery updates.",
  },
  {
    slug: "payments",
    name: "Payments",
    description: "How prices are worked out, ways to pay, your JMS wallet and refunds.",
  },
  {
    slug: "customs",
    name: "Customs",
    description: "International paperwork, duties and taxes, and what a customs hold means.",
  },
  {
    slug: "business",
    name: "Business",
    description: "Business accounts, bulk booking, team permissions, billing and the API.",
  },
  {
    slug: "riders-and-partners",
    name: "Riders and Partners",
    description: "Applying to ride or partner with JMS, approval, jobs and the rider app.",
  },
  {
    slug: "account",
    name: "Account",
    description: "Signing up, verification, passwords, notifications and installing the app.",
  },
];

export function getHelpCategory(slug: string): HelpCategory | undefined {
  return HELP_CATEGORIES.find((c) => c.slug === slug);
}

export function helpCategoryName(slug: HelpCategorySlug): string {
  return getHelpCategory(slug)?.name ?? slug;
}
