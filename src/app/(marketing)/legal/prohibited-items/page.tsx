import { LEGAL_DOCS } from "@/content/legal";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { SEVERITY_META } from "@/lib/screening/prohibited-items";
import { getProhibitedItems } from "@/server/screening/repository";
import { LegalPage } from "@/components/marketing/editorial/legal-page";
import { ItemChecker, ProhibitedTable } from "@/components/marketing/editorial/prohibited-explorer";
import { BlockSection, Callout, PlaceholderBadge } from "@/components/marketing/page/blocks";

export const revalidate = 300;

const doc = LEGAL_DOCS["prohibited-items"];

export const metadata = pageMetadata({
  title: doc.title,
  eyebrow: "Legal",
  path: "/legal/prohibited-items",
  description: doc.description,
});

export default async function ProhibitedItemsPage() {
  const items = await getProhibitedItems();
  const draft = items.some((i) => i.placeholder);
  const counts = {
    prohibited: items.filter((i) => i.severity === "prohibited").length,
    restricted: items.filter((i) => i.severity === "restricted").length,
  };

  return (
    <LegalPage doc={doc}>
      <BlockSection
        id="check-an-item"
        eyebrow="Before you book"
        title="Check an item in seconds."
        highlight={["in seconds"]}
        description="The same screening runs on every booking before payment. Test a description here first."
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ItemChecker items={items} />
          <ul className="flex flex-col gap-4">
            {(["prohibited", "restricted"] as const).map((s) => (
              <li key={s} className="flex flex-col gap-2 rounded-[24px] border border-slate-100 bg-white p-6">
                <p className="font-display text-4xl font-extrabold text-slate-900">{counts[s]}</p>
                <p className="font-semibold text-slate-900">
                  {SEVERITY_META[s].label} categories: {SEVERITY_META[s].outcome.toLowerCase()}
                </p>
                <p className="text-slate-600">{SEVERITY_META[s].description}</p>
              </li>
            ))}
          </ul>
        </div>
      </BlockSection>

      <BlockSection
        id="the-list"
        tone="white"
        eyebrow="The list"
        title="What we cannot carry, and what needs review."
        highlight={["needs review"]}
      >
        {draft ? (
          <Callout title="Draft list" tone="warning">
            <PlaceholderBadge>[PLACEHOLDER: prohibited items list to be reviewed and approved by JMS]</PlaceholderBadge>
            <p className="mt-2">
              This is a starting list based on common courier rules. JMS will confirm it, and add route and country
              rules, before launch.
            </p>
          </Callout>
        ) : null}
        <ProhibitedTable items={items} />
      </BlockSection>
    </LegalPage>
  );
}
