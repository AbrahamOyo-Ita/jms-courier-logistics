import { WhenKnown } from "@/components/marketing/placeholder-values";
import Link from "next/link";
import { Briefcase, Building2, Calculator, Clock, Handshake, Headset, ShieldCheck, Truck, Users } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { getJobOpenings } from "@/server/content/repository";
import { applyMailto } from "@/lib/help/careers";
import { Part } from "@/components/marketing/page/part";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { HIRING_STEPS, RoleList } from "@/components/marketing/help/careers";
import { fill } from "@/lib/cms/fill";
import { pageSeo, pageText, withText } from "@/server/content/page-text";

export const revalidate = 300;

export const generateMetadata = () =>
  pageSeo("careers", {
    title: "Careers: logistics jobs at JMS",
    eyebrow: "Careers at JMS",
    path: "/careers",
    description:
      "Work at JMS Courier & Logistics. See open roles in operations, hubs, customer support, finance and partner management, and how we hire.",
  });

const CULTURE = [
  {
    icon: Clock,
    title: "On time is the job",
    body: "Every role at JMS, from the hub counter to finance, exists to get a parcel where it needs to go, when we said it would.",
  },
  {
    icon: ShieldCheck,
    title: "Care with every parcel",
    body: "We treat each shipment as someone's livelihood or something they love, because it usually is.",
  },
  {
    icon: Handshake,
    title: "One team with our partners",
    body: "Riders and partner fleets carry our name. We work with them as partners, with clear rules and fair treatment.",
  },
  {
    icon: Headset,
    title: "Honest with customers",
    body: "We tell customers the truth about prices, delays and problems, and fix what we can.",
  },
];

const TEAMS = [
  {
    icon: Building2,
    title: "Hubs and offices",
    body: "Check-in, weighing, sorting and dispatch at JMS hubs and offices.",
  },
  {
    icon: Truck,
    title: "Operations",
    body: "Routing, exceptions and scheduling across road, air and sea, with our partner fleets and riders.",
  },
  {
    icon: Headset,
    title: "Customer support",
    body: "Tracking enquiries, support tickets and claims, by phone, email and chat.",
  },
  {
    icon: Calculator,
    title: "Finance",
    body: "Payments, wallets, reconciliations, partner payouts and tax.",
  },
  {
    icon: Users,
    title: "Partner management",
    body: "Onboarding, approving and supporting riders and courier and freight partners.",
  },
  {
    icon: Briefcase,
    title: "Business and sales",
    body: "Helping merchants and companies ship with JMS, from first quote to regular volume.",
  },
];

const CAREER_FAQS = [
  {
    question: "How do I apply for a role?",
    answer:
      "Open the role and use the Apply button. It starts an email to {email} with the role in the subject line. Attach your CV and a short note about why the role suits you.",
  },
  {
    question: "Can I send my CV if no role fits?",
    answer:
      'Yes. Email {email} with "Application: general" in the subject and tell us the kind of work you are looking for. We will contact you if a suitable role opens.',
  },
  {
    question: "Is working as a JMS rider a staff job?",
    answer:
      "Riders work with JMS as independent partners, not as employees. They apply through the rider application, and JMS reviews and approves every rider before their first job.",
  },
  {
    question: "Where are roles based?",
    answer:
      "JMS runs its operations centrally across its network. Each advert states where the role is based and whether it involves travel.",
  },
  {
    question: "Will I be asked to pay anything to apply?",
    answer:
      "Do not pay anyone to apply for a role advertised as JMS. Genuine JMS roles are listed on this page. If someone asks you for money in the name of JMS, do not pay, and tell us through the contact page.",
  },
];

async function CareersPage() {
  const [roles, t] = await Promise.all([getJobOpenings(), pageText("careers")]);
  const { email } = brand.contact;

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[{ name: "Careers", href: "/careers" }]}
        title="Help us deliver, anywhere in the world."
        description="JMS moves goods by road, air and sea: locally, across Nigeria and internationally. We're looking for people who care about every parcel."
        image={{
          src: "/images/hero/warehouse-operations-in-golden-light.jpg",
          alt: "Parcels moving through a warehouse in warm light",
        }}
        actions={[
          { href: "#open-roles", label: "See open roles" },
          { href: "/partners/riders", label: "Become a rider" },
        ]}
      />

      {/* 2. Culture */}
      <Part first>
        <FeatureGrid
          id="culture"
          tone="white"
          label="How we work"
          title="Your package. Our priority. That starts with us."
          description="These are the standards we hold ourselves to, and the ones we hire for."
          columns={4}
          items={CULTURE}
        />
      </Part>

      {/* 3. Teams */}
      <Part>
        <FeatureGrid
          id="teams"
          label="Where you could fit"
          title="The teams that keep JMS moving."
          description="Not every team is hiring at any one time. Open roles are listed below."
          items={TEAMS}
        />
      </Part>

      {/* 4. Benefits */}
      <Part>
        <SplitFeature
          id="benefits"
          tone="dark"
          label="Benefits"
          title="What you get, stated plainly."
          body={
            <>
              <p>
                We would rather say nothing than promise perks we have not confirmed. The pay and benefits for each role
                are set out in your written offer.
              </p>
              <WhenKnown token="[PLACEHOLDER: employee benefits (leave, health cover, pension, training), supplied by JMS HR]">
                <p>
                  <PlaceholderBadge>
                    [PLACEHOLDER: employee benefits (leave, health cover, pension, training), supplied by JMS HR]
                  </PlaceholderBadge>
                </p>
              </WhenKnown>
            </>
          }
          image={{
            src: "/images/hero/warehouse-worker-scanning-package.jpg",
            alt: "A JMS team member scanning a package in the warehouse",
          }}
        />
      </Part>

      {/* 5. Open roles */}
      <Part>
        <BlockSection
          id="open-roles"
          tone="white"
          label="Open roles"
          title={roles.length ? `${roles.length} open ${roles.length === 1 ? "role" : "roles"}.` : "Open roles."}
        >
          {roles.length ? (
            <RoleList roles={roles} />
          ) : (
            <EmptyState
              icon={<Briefcase />}
              title="No open roles right now"
              description={
                <>
                  We are not hiring for any role at the moment. Send your CV to {brand.contact.email} and we will
                  contact you if a suitable role opens.
                </>
              }
              action={
                <Button asChild variant="primary" arrow>
                  <a href={applyMailto()}>Send your CV</a>
                </Button>
              }
            />
          )}
        </BlockSection>
      </Part>

      {/* 6. Hiring process */}
      <Part>
        <Steps
          id="hiring"
          label="How we hire"
          title="Four steps, no surprises."
          steps={HIRING_STEPS}
          footer={<PlaceholderBadge>[PLACEHOLDER: typical hiring timeline, supplied by JMS HR]</PlaceholderBadge>}
        />
      </Part>

      {/* 7. How to apply */}
      <Part>
        <ChecklistColumns
          id="apply"
          tone="white"
          label="Applying"
          title="A strong application, in three parts."
          columns={[
            {
              title: "Send",
              items: [
                "Your CV, as a PDF if you can",
                "A short note: why this role, why JMS",
                "Your phone number and where you are based",
              ],
            },
            {
              title: "Show",
              items: [
                "Experience with logistics, customers or numbers, if you have it",
                "Times you solved a problem under pressure",
                "Tools you are comfortable with",
              ],
            },
            {
              title: "Avoid",
              kind: "dont",
              items: [
                "Paying anyone to apply or to get an interview",
                "Sending documents to anyone other than the address in the advert",
                "One CV for every role without a note",
              ],
            },
          ]}
          footer={
            <Callout title="Be careful of job scams" tone="warning">
              Genuine JMS roles are listed on this page and applications go to {brand.contact.email}. If anyone asks you
              for money in the name of JMS, do not pay, and{" "}
              <Link href="/contact" className="font-medium underline underline-offset-4">
                tell us
              </Link>
              .
            </Callout>
          }
        />
      </Part>

      {/* 8. Riders */}
      <Part>
        <SplitFeature
          id="riders"
          label="Looking for delivery work?"
          title="Ride with JMS as a verified partner."
          body={
            <p>
              Riders work with JMS as independent partners. Apply with your ID, licence and vehicle papers. JMS reviews
              and approves every rider before their first job, and earnings go to your rider wallet.
            </p>
          }
          image={{
            src: "/images/hero/golden-hour-delivery-ride.jpg",
            alt: "A delivery rider on the road at golden hour",
          }}
          reverse
          actions={[
            { href: "/partners/riders", label: "Become a rider" },
            { href: "/partners/couriers", label: "Partner your fleet" },
          ]}
        />
      </Part>

      {/* 9. FAQ */}
      <Part>
        <FaqSection
          id="careers-faq"
          label="Careers FAQ"
          title="Questions about working at JMS."
          faqs={CAREER_FAQS.map((f) => ({ question: f.question, answer: fill(t(f.answer), { email }) }))}
          moreHref={null}
        />
      </Part>

      {/* 10. CTA */}
      <CtaBand
        id="careers-cta"
        title="Don't see your role? Tell us anyway."
        body={fill(t("Send your CV to {email} and tell us how you would help JMS deliver."), { email })}
        actions={[
          { href: "#open-roles", label: "See open roles" },
          { href: "/about", label: "About JMS" },
        ]}
      />
    </main>
  );
}

export default withText("careers", CareersPage);
