import { Suspense } from "react";
import Link from "next/link";
import { Clock, Mail, MapPin, MessageCircle, Phone, Route as RouteIcon } from "lucide-react";

import { brand, isPlaceholder } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { showPlaceholders } from "@/lib/content/visibility";
import { whatsappUrl } from "@/lib/marketing/contact";
import { socialLinks } from "@/lib/marketing/site-map";
import { CONTACT_TOPICS, CONTACT_TOPIC_META } from "@/lib/contact/schema";
import { getFaqs } from "@/server/content/repository";
import { getNetwork, getOffices } from "@/server/network/repository";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  CtaBand,
  FaqSection,
  PlaceholderBadge,
  SimpleTable,
  TableSection,
} from "@/components/marketing/page/blocks";
import { SocialIcons } from "@/components/marketing/layout/social-icons";
import { ContactForm } from "@/components/marketing/network/contact-form";
import { OfficeCard } from "@/components/marketing/network/office-card";
import { OfficeLocatorMap } from "@/components/marketing/network/office-locator-map";
import { Button } from "@/components/ui/button";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Contact JMS",
  eyebrow: "Contact",
  path: "/contact",
  description:
    "Call, email or message JMS Courier & Logistics. Sales, support, partnerships and media enquiries go straight to the right team.",
});

const TOPIC_DETAIL: Record<(typeof CONTACT_TOPICS)[number], string> = {
  sales: "Business accounts, volume shipping, e-commerce integrations and new routes.",
  support: "A shipment that's late, held or damaged, a payment question or a claim. Add your tracking ID.",
  partnerships: "Riders and courier or freight companies who want to work with JMS.",
  media: "Interviews, press information and permission to use the JMS brand.",
  other: "Anything else. We read every message and pass it to the right person.",
};

export default async function ContactPage() {
  const [faqs, offices, net] = await Promise.all([getFaqs(), getOffices(), getNetwork()]);
  const placeholders = showPlaceholders();
  const phone = brand.contact.phone;
  const tel = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const wa = whatsappUrl("Hello JMS, I have a question.");
  const social = socialLinks();
  const teaser = faqs
    .filter((f) => f.featured)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 5);
  const cityById = new Map(net.cities.map((c) => [c.id, c]));

  const hours = (label: string) =>
    isPlaceholder(brand.contact.hours) ? (
      <PlaceholderBadge key={label}>[PLACEHOLDER: {label}]</PlaceholderBadge>
    ) : (
      brand.contact.hours
    );

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Contact", href: "/contact" }]}
        eyebrow="Contact us"
        title="Talk to a real person. We're here to help."
        highlight={["We're here to help."]}
        description="Questions about a delivery, a quote or working with JMS? Call, email or send a message and it goes straight to the right team."
        image={{
          src: "/images/hero/blue-and-gold-courier-at-golden-hour.jpg",
          alt: "A JMS courier in blue and gold uniform at golden hour",
        }}
        actions={[
          { href: "#contact-form", label: "Send a message" },
          { href: tel, label: `Call ${phone}`, variant: "glass" },
        ]}
      />

      {/* 2. Contact cards */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="channels"
          tone="white"
          eyebrow="Ways to reach us"
          title="Pick the channel that suits you."
          highlight={["suits you"]}
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <li className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                <Phone aria-hidden className="size-6" />
              </span>
              <h3 className="font-display text-xl font-bold text-slate-900">Phone</h3>
              <p className="text-slate-600">For urgent delivery questions and quick quotes.</p>
              <a
                href={tel}
                className="mt-auto font-mono text-lg font-semibold text-blue-700 underline-offset-4 hover:underline"
              >
                {phone}
              </a>
            </li>
            <li className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                <MessageCircle aria-hidden className="size-6" />
              </span>
              <h3 className="font-display text-xl font-bold text-slate-900">WhatsApp</h3>
              <p className="text-slate-600">Chat with the team and share photos or documents.</p>
              {wa ? (
                <Button asChild variant="primary" arrow className="mt-auto w-fit">
                  <a href={wa} target="_blank" rel="noopener noreferrer">
                    Start a chat
                  </a>
                </Button>
              ) : (
                <PlaceholderBadge className="mt-auto w-fit">[PLACEHOLDER: WhatsApp number]</PlaceholderBadge>
              )}
            </li>
            <li className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                <Mail aria-hidden className="size-6" />
              </span>
              <h3 className="font-display text-xl font-bold text-slate-900">Email</h3>
              <p className="text-slate-600">For detailed questions, documents and business enquiries.</p>
              <a
                href={`mailto:${brand.contact.email}`}
                className="mt-auto font-medium break-all text-blue-700 underline-offset-4 hover:underline"
              >
                {brand.contact.email}
              </a>
            </li>
            <li className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                <MapPin aria-hidden className="size-6" />
              </span>
              <h3 className="font-display text-xl font-bold text-slate-900">Visit</h3>
              <p className="text-slate-600">Drop off a parcel or meet the team in person.</p>
              <a href="#office" className="mt-auto font-medium text-blue-700 underline-offset-4 hover:underline">
                See our office
              </a>
            </li>
          </ul>
        </BlockSection>
      </Suspense>

      {/* 3. Contact form */}
      <Suspense>
        <BlockSection
          id="contact-form"
          eyebrow="Send a message"
          title="Tell us what you need. We'll route it to the right team."
          highlight={["the right team"]}
          description="Choose a topic so your message lands with the people who can act on it. For a shipment, add the tracking ID."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <ContactForm />
            <aside aria-label="Before you write" className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-[24px] bg-navy-900 p-6 text-white">
                <h3 className="font-display text-lg font-bold">Tracking a parcel?</h3>
                <p className="text-white/80">The tracking page shows every scan the moment it happens.</p>
                <Button asChild variant="gold" arrow className="w-fit">
                  <Link href="/track">Track now</Link>
                </Button>
              </div>
              <div className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                <h3 className="font-display text-lg font-bold text-slate-900">Need a price?</h3>
                <p className="text-slate-600">Get an instant quote on any active route without waiting for a reply.</p>
                <Button asChild variant="outline" arrow className="w-fit">
                  <Link href="/ship">Get a quote</Link>
                </Button>
              </div>
              <div className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                <h3 className="font-display text-lg font-bold text-slate-900">Want to ride or partner?</h3>
                <p className="text-slate-600">Apply online. JMS staff review every application.</p>
                <Button asChild variant="outline" arrow className="w-fit">
                  <Link href="/partners">Partner with JMS</Link>
                </Button>
              </div>
            </aside>
          </div>
        </BlockSection>
      </Suspense>

      {/* 4. Who handles what */}
      <Suspense>
        <TableSection
          id="routing"
          tone="white"
          eyebrow="Who handles what"
          title="Every topic has a team behind it."
          highlight={["a team behind it"]}
          caption="Contact topics and the team that handles them"
          columns={["Topic", "Handled by", "Write to us about"]}
          rows={CONTACT_TOPICS.map((t) => ({
            key: t,
            cells: [CONTACT_TOPIC_META[t].label, CONTACT_TOPIC_META[t].team, TOPIC_DETAIL[t]],
          }))}
        />
      </Suspense>

      {/* 5. Our office */}
      <Suspense>
        <BlockSection
          id="office"
          eyebrow="Our office"
          title="Meet us in person."
          highlight={["in person"]}
          description="Our operations are run centrally across the network. This is where you can drop off parcels and speak to the team face to face."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <OfficeLocatorMap offices={offices} cities={net.cities} showPlaceholderLabel={placeholders} />
            <ul className="flex flex-col gap-4">
              {offices.map((o) => (
                <li key={o.id}>
                  <OfficeCard office={o} city={cityById.get(o.cityId)} showPlaceholderLabel={false} />
                </li>
              ))}
            </ul>
          </div>
        </BlockSection>
      </Suspense>

      {/* 6. Hours */}
      <Suspense>
        <BlockSection
          id="hours"
          tone="white"
          eyebrow="Opening hours"
          title="When we're available."
          highlight={["available"]}
          description="Messages sent through the form or by email outside these hours are answered when the team is back."
        >
          <SimpleTable
            caption="JMS support and office hours by channel"
            columns={["Channel", "Hours"]}
            rows={[
              { key: "phone", cells: ["Phone support", hours("phone support hours")] },
              { key: "whatsapp", cells: ["WhatsApp", hours("WhatsApp hours")] },
              { key: "email", cells: ["Email and contact form", "Any time. Replies during support hours."] },
              {
                key: "office",
                cells: [
                  "Office visits",
                  offices[0]?.hours ?? <PlaceholderBadge key="o">[PLACEHOLDER: office opening hours]</PlaceholderBadge>,
                ],
              },
            ]}
          />
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Clock aria-hidden className="size-4" /> All times are West Africa Time (WAT).
          </p>
        </BlockSection>
      </Suspense>

      {/* 7. Social */}
      <Suspense>
        <BlockSection
          id="social"
          eyebrow="Follow JMS"
          title="News, shipping tips and new routes."
          highlight={["new routes"]}
          description="Follow us for service updates and announcements when new corridors open."
        >
          {social.length ? (
            <SocialIcons
              links={social}
              itemClassName="size-12 rounded-full border border-slate-100 bg-white text-blue-700 hover:bg-accent"
            />
          ) : (
            <div className="flex flex-col gap-3">
              <PlaceholderBadge className="w-fit">
                [PLACEHOLDER: social media profile links (Facebook, X, LinkedIn, Instagram)]
              </PlaceholderBadge>
              <p className="text-slate-600">
                Until then, subscribe to the newsletter at the bottom of this page, or see{" "}
                <Link href="/network#corridors" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                  <RouteIcon aria-hidden className="mr-1 inline size-4" />
                  corridors opening next
                </Link>
                .
              </p>
            </div>
          )}
        </BlockSection>
      </Suspense>

      {/* 8. FAQ teaser (CMS) */}
      <Suspense>
        {teaser.length ? (
          <FaqSection
            id="contact-faq"
            eyebrow="Quick answers"
            title="Your question may already be answered."
            highlight={["already be answered"]}
            faqs={teaser.map(({ question, answer }) => ({ question, answer }))}
          />
        ) : null}
      </Suspense>

      {/* 9. CTA */}
      <CtaBand
        id="contact-cta"
        title="Your package. Our priority."
        highlight="Our priority."
        body={brand.lines.reach}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}
