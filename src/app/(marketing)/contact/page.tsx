import Link from "next/link";
import { Clock, Route as RouteIcon } from "lucide-react";

import { showPlaceholders } from "@/lib/content/visibility";
import { whatsappUrl } from "@/lib/marketing/contact";
import { CONTACT_TOPICS, CONTACT_TOPIC_META } from "@/lib/contact/schema";
import { getFaqs } from "@/server/content/repository";
import { getNetwork, getOffices } from "@/server/network/repository";
import { Part } from "@/components/marketing/page/part";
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
import { ContactChannels } from "@/components/marketing/network/contact-channels";
import { SentObject } from "@/components/marketing/services/iso";
import { ContactForm } from "@/components/marketing/network/contact-form";
import { OfficeCard } from "@/components/marketing/network/office-card";
import { OfficeLocatorMap } from "@/components/marketing/network/office-locator-map";
import { Button } from "@/components/ui/button";
import { pageSeo, withText } from "@/server/content/page-text";
import { brand } from "@/lib/config/brand";
import { getContact, getSocialLinks } from "@/server/content/settings";

export const revalidate = 300;

export const generateMetadata = () =>
  pageSeo("contact", {
    title: "Contact JMS: phone, email and office address",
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

async function ContactPage() {
  const [faqs, offices, net, contact, social] = await Promise.all([
    getFaqs(),
    getOffices(),
    getNetwork(),
    getContact(),
    getSocialLinks(),
  ]);
  const placeholders = showPlaceholders();
  const phone = contact.phone;
  const tel = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const wa = whatsappUrl("Hello JMS, I have a question.", contact.whatsapp);
  const teaser = faqs
    .filter((f) => f.featured)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 5);
  const cityById = new Map(net.cities.map((c) => [c.id, c]));

  const hours = (label: string) =>
    !contact.hours ? <PlaceholderBadge key={label}>{`[PLACEHOLDER: ${label}]`}</PlaceholderBadge> : contact.hours;

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Contact", href: "/contact" }]}
        title="Talk to a real person. We're here to help."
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
      <Part first>
        <BlockSection
          compact
          id="channels"
          tone="white"
          label="Ways to reach us"
          title="Pick the channel that suits you."
        >
          <ContactChannels
            phone={phone}
            email={contact.email}
            whatsapp={wa}
            office={offices[0]}
            city={offices[0] ? cityById.get(offices[0].cityId) : undefined}
          />
        </BlockSection>
      </Part>

      {/* 3. Contact form */}
      <Part>
        <BlockSection
          compact
          id="contact-form"
          label="Send a message"
          title="Tell us what you need. We'll route it to the right team."
          description="Choose a topic so your message lands with the people who can act on it. For a shipment, add the tracking ID."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <ContactForm />
            <aside aria-label="Before you write" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 lg:grid-rows-3">
              <Shortcut
                className="bg-navy-950 text-white"
                title="Tracking a parcel?"
                text="The tracking page shows every scan the moment it happens."
                action={{ href: "/track", label: "Track now", variant: "gold" }}
                art={<SentObject icon="smartphone" a="gold" b="blue" className={SHORTCUT_ART} />}
              />
              <Shortcut
                className="bg-gold-400 text-navy-950"
                title="Need a price?"
                text="Get an instant quote on any active route without waiting for a reply."
                action={{ href: "/ship", label: "Get a quote", variant: "white" }}
                art={<SentObject icon="store" a="blue" b="white" className={SHORTCUT_ART} />}
              />
              <Shortcut
                className="bg-blue-700 text-white"
                title="Want to ride or partner?"
                text="Apply online. JMS staff review every application."
                action={{ href: "/partners", label: "Partner with JMS", variant: "white" }}
                art={<SentObject icon="briefcase" a="gold" b="white" className={SHORTCUT_ART} />}
              />
            </aside>
          </div>
        </BlockSection>
      </Part>

      {/* 4. Who handles what */}
      <Part>
        <TableSection
          id="routing"
          tone="white"
          label="Who handles what"
          title="Every topic has a team behind it."
          caption="Contact topics and the team that handles them"
          columns={["Topic", "Handled by", "Write to us about"]}
          rows={CONTACT_TOPICS.map((t) => ({
            key: t,
            cells: [CONTACT_TOPIC_META[t].label, CONTACT_TOPIC_META[t].team, TOPIC_DETAIL[t]],
          }))}
        />
      </Part>

      {/* 5. Our office */}
      <Part>
        <BlockSection
          compact
          id="office"
          label="Our office"
          title="Meet us in person."
          description="Operations are run centrally across the network. Come here to drop off parcels and speak to the team."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <OfficeLocatorMap
              offices={offices}
              cities={net.cities}
              showPlaceholderLabel={placeholders}
              className="lg:min-h-[clamp(430px,56svh,520px)]"
            />
            <ul className="flex flex-col gap-4">
              {offices.map((o) => (
                <li key={o.id} className="flex-1">
                  <OfficeCard
                    office={o}
                    city={cityById.get(o.cityId)}
                    showPlaceholderLabel={false}
                    phone={phone}
                    className="h-full"
                  />
                </li>
              ))}
            </ul>
          </div>
        </BlockSection>
      </Part>

      {/* 6. Hours */}
      <Part>
        <BlockSection
          id="hours"
          tone="white"
          label="Opening hours"
          title="When we're available."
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
      </Part>

      {/* 7. Social */}
      <Part>
        <BlockSection
          id="social"
          label="Follow JMS"
          title="News, shipping tips and new routes."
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
                <Link
                  href="/network#corridors"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  <RouteIcon aria-hidden className="mr-1 inline size-4" />
                  corridors opening next
                </Link>
                .
              </p>
            </div>
          )}
        </BlockSection>
      </Part>

      {/* 8. FAQ teaser (CMS) */}
      <Part>
        {teaser.length ? (
          <FaqSection
            id="contact-faq"
            label="Quick answers"
            title="Your question may already be answered."
            faqs={teaser.map(({ question, answer }) => ({ question, answer }))}
          />
        ) : null}
      </Part>

      {/* 9. CTA */}
      <CtaBand
        id="contact-cta"
        title="Your package. Our priority."
        body={brand.lines.reach}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/track", label: "Track a parcel" },
        ]}
      />
    </main>
  );
}

const SHORTCUT_ART = "absolute -right-4 -bottom-3 -z-10 w-[132px]";

/** What most people actually want when they reach for a contact form, one tap away. */
function Shortcut({
  className,
  title,
  text,
  action,
  art,
}: {
  className: string;
  title: string;
  text: string;
  action: { href: string; label: string; variant: "gold" | "white" };
  art: React.ReactNode;
}) {
  return (
    <div
      className={`group relative isolate flex flex-col items-start gap-2 overflow-hidden rounded-[28px] p-6 ${className}`}
    >
      {art}
      <h3 className="font-display text-xl font-bold">{title}</h3>
      <p className="max-w-[26ch] text-[15px] leading-relaxed opacity-90">{text}</p>
      <Button asChild variant={action.variant} arrow className="mt-auto">
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </div>
  );
}

export default withText("contact", ContactPage);
