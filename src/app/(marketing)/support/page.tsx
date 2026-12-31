import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  Calculator,
  Camera,
  ClipboardList,
  Clock,
  Download,
  FileSearch,
  Map as MapIcon,
  PackageSearch,
  Receipt,
  Smartphone,
} from "lucide-react";

import { brand } from "@/lib/config/brand";
import { getFaqs } from "@/server/content/repository";
import { articlesInCategory, buildHelpIndex, HELP_CATEGORIES, popularArticles } from "@/lib/help/articles";
import { statusPageUrl } from "@/lib/help/config";
import { Part } from "@/components/marketing/page/part";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  Steps,
} from "@/components/marketing/page/blocks";
import { HelpSearch } from "@/components/marketing/help/help-search";
import { ArticleList } from "@/components/marketing/help/article-list";
import { ContactOptions } from "@/components/marketing/help/contact-options";
import { HELP_CATEGORY_ICONS } from "@/components/marketing/help/category-icons";
import { stripPlaceholders } from "@/components/marketing/help/rich-text";
import { pageSeo, withText } from "@/server/content/page-text";

export const revalidate = 300;

export const generateMetadata = () =>
  pageSeo("support", {
    title: "Help centre: shipping, tracking and payments",
    eyebrow: "Support",
    path: "/support",
    description:
      "Answers on shipping, tracking, payments, customs, business accounts, riders and partners, and your JMS account. Search the help centre or contact support.",
  });

const TOOLS = [
  {
    icon: PackageSearch,
    title: "Track a parcel",
    body: "Enter a tracking ID like JMS-NG-GH-000125 to see the latest status and timeline.",
    href: "/track",
  },
  {
    icon: Calculator,
    title: "Get a quote",
    body: "See every service on your route with its price and transit time before you book.",
    href: "/ship",
  },
  {
    icon: Ban,
    title: "Check prohibited items",
    body: "What you can and cannot send. Every item is screened before payment.",
    href: "/legal/prohibited-items",
  },
  {
    icon: MapIcon,
    title: "Routes and offices",
    body: "The routes open today, and where to drop off a parcel in person.",
    href: "/network",
  },
  {
    icon: Receipt,
    title: "How pricing works",
    body: "The formula behind every quote, and a volumetric weight calculator.",
    href: "/pricing",
  },
  {
    icon: Download,
    title: "Install the JMS app",
    body: "Faster tracking and push updates, installed straight from your browser.",
    href: "/support/account/install-the-jms-app",
  },
];

const CLAIM_STEPS = [
  {
    title: "Report it",
    body: (
      <>
        Contact support with your tracking ID as soon as you notice damage, loss or a delay.{" "}
        <PlaceholderBadge>[PLACEHOLDER: reporting deadline]</PlaceholderBadge>
      </>
    ),
  },
  {
    title: "Send evidence",
    body: "Photos of the parcel, the packaging and the damage, plus proof of the item's value such as a receipt or invoice. Keep the packaging.",
  },
  {
    title: "We review",
    body: "Our claims team checks the tracking history, scans and proof of delivery, and may ask for more information.",
  },
  {
    title: "Decision and payout",
    body: (
      <>
        You receive a written decision. Approved claims are paid under the claims policy and any cover you added.{" "}
        <PlaceholderBadge>[PLACEHOLDER: claim timelines and payout method]</PlaceholderBadge>
      </>
    ),
  },
];

async function SupportPage() {
  const faqs = await getFaqs();
  const index = buildHelpIndex(faqs);
  const featured = faqs.filter((f) => f.featured).slice(0, 6);
  const status = statusPageUrl();

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero with search */}
      <PageHero
        crumbs={[{ name: "Help centre", href: "/support" }]}
        title="How can we help you today?"
        description={`Search guides and answers on shipping, tracking, payments and more. ${brand.tagline}`}
        image={{
          src: "/images/hero/warehouse-worker-scanning-package.jpg",
          alt: "A JMS team member scanning a parcel in a warehouse",
        }}
      >
        <HelpSearch
          index={index}
          suggestions={["Tracking ID", "Volumetric weight", "Customs hold", "Wallet", "Install app"]}
        />
      </PageHero>

      {/* 2. Categories */}
      <Part first>
        <FeatureGrid
          id="categories"
          tone="white"
          label="Browse by topic"
          title="Find answers by category."
          columns={4}
          items={HELP_CATEGORIES.map((c) => ({
            icon: HELP_CATEGORY_ICONS[c.slug],
            title: c.name,
            body: c.description,
            href: `/support/${c.slug}`,
            tag: `${articlesInCategory(c.slug).length} articles`,
          }))}
          footer={
            <p className="text-slate-600">
              Prefer quick answers?{" "}
              <Link href="/faq" className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight">
                Browse all {faqs.length} frequently asked questions
              </Link>
              .
            </p>
          }
        />
      </Part>

      {/* 3. Popular articles */}
      <Part>
        <BlockSection
          id="popular"
          label="Popular articles"
          title="What most people ask about."
          description="Start here. These guides answer the questions we hear most often."
        >
          <ArticleList articles={popularArticles()} />
        </BlockSection>
      </Part>

      {/* 4. Self-service tools */}
      <Part>
        <FeatureGrid
          id="tools"
          tone="dark"
          label="Do it yourself"
          title="Most things you can sort out yourself."
          items={TOOLS}
        />
      </Part>

      {/* 5. Contact options */}
      <Part>
        <ContactOptions />
      </Part>

      {/* 6. Hours and what to have ready */}
      <Part>
        <BlockSection
          id="hours"
          tone="white"
          label="Support hours"
          title="When we're available, and how to get help faster."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 lg:grid-cols-3">
            <div className="flex flex-col gap-3 rounded-3xl bg-navy-900 p-6 text-white">
              <Clock aria-hidden className="size-7 text-gold-400" />
              <h3 className="font-display text-xl font-bold">Office hours</h3>
              <p className="text-white/80">Phone and walk-in support hours:</p>
              <PlaceholderBadge>[PLACEHOLDER: support and office hours]</PlaceholderBadge>
              <p className="text-white/80">
                Email and the contact form are open any time. We reply in order of urgency.
              </p>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <ClipboardList aria-hidden className="size-7 text-blue-700" />
              <h3 className="font-display text-xl font-bold text-slate-900">Have this ready</h3>
              <ul className="flex flex-col gap-2 text-slate-700">
                {[
                  "Your tracking ID (JMS-XX-XX-000000)",
                  "The phone number or email used to book",
                  "Your payment reference, for billing questions",
                  "Photos, if anything is damaged",
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-blue-600" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <Camera aria-hidden className="size-7 text-blue-700" />
              <h3 className="font-display text-xl font-bold text-slate-900">Response times</h3>
              <p className="text-slate-700">
                Urgent delivery issues, like a rider who cannot find you, are handled first. Everything else is answered
                in the order it arrives.
              </p>
              <PlaceholderBadge>[PLACEHOLDER: target response times per channel]</PlaceholderBadge>
            </div>
          </div>
        </BlockSection>
      </Part>

      {/* 7. Claims process summary */}
      <Part>
        <Steps
          id="claims"
          label="Claims"
          title="If something goes wrong, here's what happens."
          description="Claims for damage, loss or delay follow the same four steps. The full rules are in our claims policy."
          steps={CLAIM_STEPS}
          footer={
            <div className="flex flex-col gap-4">
              <Callout title="Add cover for valuable items">
                You can add insurance cover when you book. Cover options and limits are shown at checkout.{" "}
                <PlaceholderBadge>[PLACEHOLDER: insurance options and limits]</PlaceholderBadge>
              </Callout>
              <p className="text-slate-600">
                Read the{" "}
                <Link
                  href="/legal/claims-policy"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  claims policy
                </Link>{" "}
                or{" "}
                <Link
                  href="/support/tracking/delivery-exceptions"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  what each delivery exception means
                </Link>
                .
              </p>
            </div>
          }
        />
      </Part>

      {/* 8. Service status and platform notes */}
      <Part>
        <BlockSection
          id="status"
          tone="white"
          label="Service status"
          title="Is something not working?"
          description={
            status
              ? "Check the status page first. If there is a known problem with tracking, payments or notifications, it is posted there."
              : "Try the quick checks below. If it still doesn't work, tell us what you see and we'll look into it."
          }
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 lg:grid-cols-3">
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <AlertTriangle aria-hidden className="size-7 text-blue-700" />
              <h3 className="font-display text-xl font-bold text-slate-900">
                {status ? "System status" : "Page not loading?"}
              </h3>
              {status ? (
                <a
                  href={status}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  View the JMS status page
                </a>
              ) : (
                <p className="text-slate-700">
                  Reload the page and check your connection. Still stuck?{" "}
                  <Link href="/contact" className="font-medium text-blue-700 underline underline-offset-4">
                    Tell us what happened
                  </Link>{" "}
                  and include your tracking ID if you have one.
                </p>
              )}
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <Smartphone aria-hidden className="size-7 text-blue-700" />
              <h3 className="font-display text-xl font-bold text-slate-900">No push on iPhone?</h3>
              <p className="text-slate-700">
                Apple only sends push notifications to web apps added to the Home Screen (iOS 16.4 or later).{" "}
                <Link
                  href="/support/account/install-the-jms-app"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  How to install JMS
                </Link>
                .
              </p>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-900/20 pt-6">
              <FileSearch aria-hidden className="size-7 text-blue-700" />
              <h3 className="font-display text-xl font-bold text-slate-900">Tracking ID not found?</h3>
              <p className="text-slate-700">
                Check the format (JMS, two letters, two letters, six digits) and the letter O against zero.{" "}
                <Link
                  href="/support/tracking/how-to-track-a-shipment"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  More tracking tips
                </Link>
                .
              </p>
            </div>
          </div>
        </BlockSection>
      </Part>

      {/* 9. FAQ preview (FAQPage JSON-LD lives on /faq) */}
      <Part>
        <FaqSection
          id="support-faq"
          tone="light"
          label="Quick answers"
          title="Frequently asked questions."
          jsonLd={false}
          faqs={featured.map((f) => ({ question: f.question, answer: stripPlaceholders(f.answer) }))}
        />
      </Part>

      {/* 10. CTA */}
      <CtaBand
        id="support-cta"
        title="Still stuck? We'll sort it out."
        body="Send us the details and a real person from the JMS support team will get back to you."
        actions={[
          { href: "/contact", label: "Contact support" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}

export default withText("support", SupportPage);
