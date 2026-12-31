import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Banknote,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  Mail,
  MapPin,
  UserPlus,
  Users,
} from "lucide-react";

import { brand, siteUrl } from "@/lib/config/brand";
import type { JobOpening } from "@/lib/content/schema";
import { getJobOpenings } from "@/server/content/repository";
import { applyMailto, careersRoleHref, jobPostingJsonLd, WORK_MODES } from "@/lib/help/careers";
import { Part } from "@/components/marketing/page/part";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  ChecklistColumns,
  CtaBand,
  SplitFeature,
  Steps,
} from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { HIRING_STEPS, RoleList } from "@/components/marketing/help/careers";
import { fill } from "@/lib/cms/fill";
import { pageSeo, pageText, withText } from "@/server/content/page-text";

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
  return pageSeo("careers/role", {
    title: `${job.title} (${job.team})`,
    eyebrow: "Careers at JMS",
    path: careersRoleHref(job.slug),
    description: job.summary,
    noIndex: job.placeholder,
  });
}

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const Day = ({ iso }: { iso: string }) => <time dateTime={iso}>{dateFormat.format(new Date(iso))}</time>;

async function RolePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const all = await getJobOpenings();
  const job = all.find((j) => j.slug === slug);
  if (!job) notFound();
  const others = all.filter((j) => j.slug !== job.slug).slice(0, 4);
  const posting = jobPostingJsonLd(siteUrl(), job);
  const email = job.applyEmail ?? brand.contact.email;
  const t = await pageText("careers/role");
  const apply = applyMailto(job, email);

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
        </div>
      </PageHero>

      {/* 2. At a glance */}
      <Part first>
        <BlockSection id="overview" tone="white" label="At a glance" title="About this role.">
          <dl className="grid grid-cols-1 gap-x-8 gap-y-7 rounded-[28px] bg-accent p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
            {[
              { icon: Users, label: "Team", value: job.team },
              { icon: MapPin, label: "Location", value: job.location },
              { icon: Briefcase, label: "Type of job", value: job.employmentType },
              { icon: Building2, label: "Where you work", value: WORK_MODES[job.workMode] },
              ...(job.salary ? [{ icon: Banknote, label: "Pay", value: job.salary }] : []),
              ...(job.openings > 1 ? [{ icon: UserPlus, label: "Places", value: job.openings }] : []),
              { icon: CalendarDays, label: "Posted", value: <Day iso={job.postedAt} /> },
              ...(job.closesAt ? [{ icon: CalendarClock, label: "Apply by", value: <Day iso={job.closesAt} /> }] : []),
            ].map((d) => (
              <div key={d.label} className="flex items-start gap-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-blue-700">
                  <d.icon aria-hidden className="size-5" />
                </span>
                <div>
                  <dt className="text-sm text-slate-600">{d.label}</dt>
                  <dd className="mt-0.5 font-display text-lg leading-snug font-bold text-slate-900">{d.value}</dd>
                </div>
              </div>
            ))}
          </dl>
          <p className="max-w-3xl text-lg leading-relaxed text-slate-700">{job.summary}</p>
        </BlockSection>
      </Part>

      {/* 3. Responsibilities and requirements */}
      <Part>
        <ChecklistColumns
          id="the-work"
          label="The work"
          title="What you'll do, and what you'll bring."
          columns={[
            { title: "What you'll do", items: job.responsibilities },
            { title: "What you'll bring", items: job.requirements },
          ]}
        />
      </Part>

      {/* 4. Pay and benefits */}
      <Part>
        <BlockSection
          id="pay"
          tone="white"
          label="Pay and benefits"
          title={job.salary ?? "Set out in writing."}
          description="Pay, benefits and working hours for this role are confirmed in your written offer."
        >
          {job.benefits.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {job.benefits.map((b) => (
                <li key={b} className="flex items-center gap-3 rounded-2xl bg-gold-100 px-5 py-4 text-slate-900">
                  <Check aria-hidden className="size-5 shrink-0 text-blue-700" />
                  {b}
                </li>
              ))}
            </ul>
          ) : null}
        </BlockSection>
      </Part>

      {/* 5. How to apply */}
      <Part>
        <BlockSection id="how-to-apply" label="How to apply" title="Apply by email.">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-5 rounded-[28px] bg-white p-6 sm:p-8">
              <Mail aria-hidden className="size-7 text-blue-700" />
              <ol className="flex list-decimal flex-col gap-2 pl-5 text-slate-700 marker:font-semibold marker:text-blue-700">
                <li>Tap Apply. It opens an email to {email} with the role in the subject.</li>
                <li>Attach your CV and add a short note on why this role suits you.</li>
                <li>Add your phone number and where you are based, then send.</li>
              </ol>
              <Button asChild variant="primary" arrow className="w-fit">
                <a href={apply}>Apply for this role</a>
              </Button>
            </div>
            <Callout title="Be careful of job scams" tone="warning">
              Genuine JMS roles are listed on our careers page and applications go to {email}. If anyone asks you for
              money in the name of JMS, do not pay, and{" "}
              <Link href="/contact" className="font-medium underline underline-offset-4">
                tell us
              </Link>
              .
            </Callout>
          </div>
        </BlockSection>
      </Part>

      {/* 6. Hiring process */}
      <Part>
        <Steps id="hiring" tone="white" label="What happens next" title="How we hire." steps={HIRING_STEPS} />
      </Part>

      {/* 7. About JMS */}
      <Part>
        <SplitFeature
          id="about-jms"
          tone="dark"
          label="About JMS"
          title="More than a delivery service. A global logistics partner."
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
      </Part>

      {/* 8. Other roles */}
      <Part>
        <BlockSection id="other-roles" label="More roles" title="Other open roles.">
          {others.length ? (
            <RoleList roles={others} />
          ) : (
            <p className="text-slate-600">
              This is our only open role right now.{" "}
              <Link
                href="/careers"
                className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
              >
                Back to careers
              </Link>
              .
            </p>
          )}
        </BlockSection>
      </Part>

      {/* 9. CTA */}
      <CtaBand
        id="role-cta"
        title="Sound like you? Apply today."
        body={fill(t("Applications for {job} go to {email}."), { job: job.title, email })}
        actions={[
          { href: apply, label: "Apply for this role" },
          { href: "/careers", label: "All careers" },
        ]}
      />
    </main>
  );
}

export default withText("careers/role", RolePage);
