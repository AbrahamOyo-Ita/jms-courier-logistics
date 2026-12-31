import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LEGAL_DOCS, type LegalSlug } from "@/content/legal";
import { COOKIE_INVENTORY } from "@/content/legal/cookie-inventory";
import { LegalPage } from "@/components/marketing/editorial/legal-page";
import { BlockSection, SimpleTable } from "@/components/marketing/page/blocks";
import { Badge } from "@/components/ui/badge";
import { pageSeo, withText } from "@/server/content/page-text";

/** /legal/terms, /privacy, /claims-policy, /shipping-policy, /cookies. Prohibited items has its own route. */
const SLUGS = ["terms", "privacy", "claims-policy", "shipping-policy", "cookies"] as const satisfies LegalSlug[];

export const dynamicParams = false;

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

function docFor(slug: string) {
  return (SLUGS as readonly string[]).includes(slug) ? LEGAL_DOCS[slug as LegalSlug] : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const doc = docFor((await params).slug);
  if (!doc) return {};
  return pageSeo(`legal/${doc.slug}`, {
    title: doc.title,
    eyebrow: "Legal",
    path: `/legal/${doc.slug}`,
    description: doc.description,
  });
}

async function LegalDocPage({ params }: { params: Promise<{ slug: string }> }) {
  const doc = docFor((await params).slug);
  if (!doc) notFound();

  return (
    <LegalPage doc={doc}>
      {doc.slug === "cookies" ? (
        <BlockSection
          id="storage-list"
          label="At a glance"
          title="Every cookie and storage item we use."
          description="Taken from the app's code. Items marked planned are not active yet and are listed so you know what is coming."
        >
          <SimpleTable
            caption="Cookies and device storage used by JMS"
            columns={["Name", "Type", "Category", "Purpose", "How long"]}
            rows={COOKIE_INVENTORY.map((c) => ({
              key: c.name,
              cells: [
                <span key="n" className="flex flex-col gap-1">
                  <code className="font-mono text-sm break-words">{c.name}</code>
                  {c.status === "planned" ? <Badge variant="outline">Planned, not active</Badge> : null}
                </span>,
                c.kind,
                c.category,
                c.purpose,
                c.duration,
              ],
            }))}
          />
        </BlockSection>
      ) : null}
    </LegalPage>
  );
}

export default withText(async ({ params }) => ["legal/document", `legal/${(await params).slug}`], LegalDocPage);
