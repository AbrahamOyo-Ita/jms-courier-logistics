import * as React from "react";
import Link from "next/link";
import { FileText, Mail, Phone, Scale } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { LEGAL_DOCS, LEGAL_LAST_UPDATED, LEGAL_SLUGS, type LegalDoc } from "@/content/legal";
import { PageHero } from "@/components/marketing/page/page-hero";
import { Callout, CtaBand, PlaceholderBadge } from "@/components/marketing/page/blocks";
import { PlaceholderSlot, WhenKnown } from "@/components/marketing/placeholder-values";
import { LongForm } from "@/components/marketing/page/long-form";

/**
 * Shared layout for /legal/* pages: compact hero, a visible legal-review notice, optional
 * extra content (the prohibited items explorer, the cookie table), the long-form text
 * with a sticky table of contents, and a contact band.
 */
export function LegalPage({ doc, children }: { doc: LegalDoc; children?: React.ReactNode }) {
  const tel = brand.contact.phone.replace(/[^\d+]/g, "");
  const aside = (
    <>
      <WhenKnown token={LEGAL_LAST_UPDATED}>
        <div className="rounded-2xl border border-slate-900/15 bg-white p-5 text-sm text-slate-600">
          <p className="font-semibold text-slate-900">Last updated</p>
          <p className="mt-1">
            <PlaceholderBadge>{LEGAL_LAST_UPDATED}</PlaceholderBadge>
          </p>
        </div>
      </WhenKnown>
      <nav aria-label="Legal documents" className="rounded-2xl border border-slate-900/15 bg-white p-5">
        <p className="text-sm font-semibold text-slate-600">Legal documents</p>
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {LEGAL_SLUGS.map((slug) => {
            const current = slug === doc.slug;
            return (
              <li key={slug}>
                <Link
                  href={`/legal/${slug}`}
                  aria-current={current ? "page" : undefined}
                  className={
                    current
                      ? "flex items-center gap-2 rounded-lg bg-accent px-3 py-2 font-semibold text-blue-700"
                      : "flex items-center gap-2 rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                  }
                >
                  <FileText aria-hidden className="size-4 shrink-0" />
                  {LEGAL_DOCS[slug].name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );

  const notice = (
    <Callout title="This page is not final yet" tone="info">
      <p>We are still finalising the wording, so it may change before it takes effect. Ask us about anything unclear.</p>
    </Callout>
  );

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <PageHero
        size="compact"
        crumbs={[{ name: doc.name, href: `/legal/${doc.slug}` }]}
        title={doc.title}
        description={doc.description}
        image={doc.image}
      />

      <div className="mx-auto w-full max-w-[1440px] px-5 pt-12 md:px-10 md:pt-16">
        <div className="flex max-w-4xl flex-col gap-6">
          {/* Staff record the lawyer's review in /admin/placeholders; their note then replaces this notice. */}
          <PlaceholderSlot token="[PLACEHOLDER: legal review required]" standIn={notice} />
          <p className="flex items-start gap-3 text-lg leading-relaxed text-slate-700">
            <Scale aria-hidden className="mt-1 size-5 shrink-0 text-blue-700" />
            <span>{doc.summary}</span>
          </p>
        </div>
      </div>

      {children}

      <LongForm sections={doc.sections} aside={aside} />

      <CtaBand
        id="legal-contact"
        title="Questions about this policy? Talk to us."
        body={
          <span className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-6">
            <a
              href={`mailto:${brand.contact.email}`}
              className="inline-flex items-center gap-2 transition-colors hover:text-blue-700"
            >
              <Mail aria-hidden className="size-4" />
              {brand.contact.email}
            </a>
            <a href={`tel:${tel}`} className="inline-flex items-center gap-2 transition-colors hover:text-blue-700">
              <Phone aria-hidden className="size-4" />
              {brand.contact.phone}
            </a>
          </span>
        }
        actions={[
          { href: "/contact", label: "Contact us" },
          { href: "/support", label: "Help centre" },
        ]}
      />
    </main>
  );
}
