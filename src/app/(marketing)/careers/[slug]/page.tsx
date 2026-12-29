import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, CalendarDays, MapPin, Mail, Users } from "lucide-react";

import { brand, siteUrl } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import type { JobOpening } from "@/lib/content/schema";
import { getJobOpenings } from "@/server/content/repository";
import { applyMailto, careersRoleHref, jobPostingJsonLd } from "@/lib/help/careers";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  CtaBand,
  PlaceholderBadge,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { HIRING_STEPS, RoleList } from "@/components/marketing/help/careers";
import { RichText } from "@/components/marketing/help/rich-text";

export const revalidate = 300;

type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
  return (await getJobOpenings()).map((j) => ({ slug: j.slug }));
}

async function find(slug: string): Promise<JobOpening | undefined> {
  return (await getJobOpenings()).find((j) => j.slug === slug);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const job = await find((await params).slug);
  if (!job) return {};
  return pageMetadata({
    title: `${job.title} (${job.team})`,
    eyebrow: "Careers at JMS",
    path: careersRoleHref(job.slug),
    description: job.summary,
    noIndex: job.placeholder,
  });
}

const dateFormat = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" });

export default async function RolePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const all = await getJobOpenings();
  const job = all.find((j) => j.slug === slug);
  if (!job) notFound();
  const others = all.filter((j) => j.slug !== job.slug).slice(0, 4);
  const posting = jobPostingJsonLd(siteUrl(), job);
  const apply = applyMailto(job);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {posting ? <JsonLd data={posting} /> : null}

      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Careers", href: "/careers" },
          { name: job.title, href: careersRoleHref(job.slug) },
        ]}
        eyebrow={job.team}
        title={job.title}
        description={job.summary}
        image={{
          src: "/images/hero/warehouse-worker-scanning-package.jpg",
          alt: "A JMS team member scanning a package in the warehouse",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button asChild size="lg" variant="white" arrow>
            <a href={apply}>Apply for this role</a>
          </Button>
          {job.placeholder ? (
            <PlaceholderBadge className="w-fit">[PLACEHOLDER: sample role, not a real opening]</PlaceholderBadge>
          ) : null}
        </div>
      </PageHero>

      {/* 2. At a glance */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection id="overview" tone="white" eyebrow="At a glance" title="About this role." highlight={["role"]}>
          <dl className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, label: "Team", value: job.team },
              { icon: MapPin, label: "Location", value: <RichText text={job.location} /> },
              { icon: Briefcase, label: "Type", value: job.employmentType },
              {
                icon: CalendarDays,
                label: "Posted",
                value: <time dateTime={job.postedAt}>{dateFormat.format(new Date(job.postedAt))}</time>,
              },
            ].map((d) => (
              <div key={d.label} className="flex flex-col gap-2 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
                <dt className="flex items-center gap-2 text-sm text-slate-600">
                  <d.icon aria-hidden className="size-4 text-blue-700" />
                  {d.label}
                </dt>
                <dd className="font-display text-lg font-bold text-slate-900">{d.value}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-3xl text-lg leading-relaxed text-slate-700">{job.summary}</p>
        </BlockSection>
      </Suspense>

      {/* 3. Responsibilities and requirements */}
      <Suspense>
        <ChecklistColumns
          id="the-work"
          eyebrow="The work"
          title="What you'll do, and what you'll bring."
          highlight={["what you'll bring"]}
          columns={[
            { title: "What you'll do", items: job.responsibilities },
            { title: "What you'll bring", items: job.requirements },
          ]}
        />
      </Suspense>

      {/* 4. Pay and benefits */}
      <Suspense>
        <BlockSection
          id="pay"
          tone="white"
          eyebrow="Pay and benefits"
          title="Set out in writing."
          highlight={["in writing"]}
          description="Pay, benefits and working hours for this role are confirmed in your written offer."
        >
          <PlaceholderBadge>[PLACEHOLDER: salary range, benefits and working hours for this role]</PlaceholderBadge>
        </BlockSection>
      </Suspense>

      {/* 5. How to apply */}
      <Suspense>
        <BlockSection id="how-to-apply" eyebrow="How to apply" title="Apply by email." highlight={["by email"]}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
              <Mail aria-hidden className="size-7 text-blue-700" />
              <ol className="flex list-decimal flex-col gap-2 pl-5 text-slate-700 marker:font-semibold marker:text-blue-700">
                <li>Tap Apply. It opens an email to {brand.contact.email} with the role in the subject.</li>
                <li>Attach your CV and add a short note on why this role suits you.</li>
                <li>Add your phone number and where you are based, then send.</li>
              </ol>
              <Button asChild variant="primary" arrow className="w-fit">
                <a href={apply}>Apply for this role</a>
              </Button>
            </div>
            <Callout title="Be careful of job scams" tone="warning">
              Genuine JMS roles are listed on our careers page and applications go to {brand.contact.email}. If anyone
              asks you for money in the name of JMS, do not pay, and{" "}
              <Link href="/contact" className="font-medium underline underline-offset-4">
                tell us
              </Link>
              .
            </Callout>
          </div>
        </BlockSection>
      </Suspense>

      {/* 6. Hiring process */}
      <Suspense>
        <Steps
          id="hiring"
          tone="white"
          eyebrow="What happens next"
          title="How we hire."
          highlight={["hire"]}
          steps={HIRING_STEPS}
        />
      </Suspense>

      {/* 7. About JMS */}
      <Suspense>
        <SplitFeature
          id="about-jms"
          tone="dark"
          eyebrow="About JMS"
          title="More than a delivery service. A global logistics partner."
          highlight={["A global logistics partner."]}
          body={
            <p>
              JMS moves documents, parcels and cargo by road, air and sea: locally, across Nigeria and internationally.
              We run booking, tracking and customer care ourselves, with approved partner fleets and verified riders.
            </p>
          }
          image={{
            src: "/images/hero/golden-hour-container-port.jpg",
            alt: "Shipping containers stacked at a port at golden hour",
          }}
          actions={[
            { href: "/about", label: "About JMS" },
            { href: "/network", label: "Our network" },
          ]}
        />
      </Suspense>

      {/* 8. Other roles */}
      <Suspense>
        <BlockSection id="other-roles" eyebrow="More roles" title="Other open roles." highlight={["open roles"]}>
          {others.length ? (
            <RoleList roles={others} />
          ) : (
            <p className="text-slate-600">
              This is our only open role right now.{" "}
              <Link href="/careers" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                Back to careers
              </Link>
              .
            </p>
          )}
        </BlockSection>
      </Suspense>

      {/* 9. CTA */}
      <CtaBand
        id="role-cta"
        title={`Sound like you? Apply today.`}
        highlight="Apply today."
        body={`Applications for ${job.title} go to ${brand.contact.email}.`}
        actions={[
          { href: apply, label: "Apply for this role" },
          { href: "/careers", label: "All careers" },
        ]}
      />
    </main>
  );
}
