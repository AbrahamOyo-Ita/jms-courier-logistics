import { LEGAL_DOCS } from "@/content/legal";
import { SEVERITY_META } from "@/lib/screening/prohibited-items";
import { getProhibitedItems } from "@/server/screening/repository";
import { LegalPage } from "@/components/marketing/editorial/legal-page";
import { ItemChecker, ProhibitedTable } from "@/components/marketing/editorial/prohibited-explorer";
import { BlockSection, Callout } from "@/components/marketing/page/blocks";
import { pageSeo, withText } from "@/server/content/page-text";

export const revalidate = 300;

const doc = LEGAL_DOCS["prohibited-items"];

export const generateMetadata = () =>
  pageSeo("legal/prohibited-items", {
    title: doc.title,
    eyebrow: "Legal",
    path: "/legal/prohibited-items",
    description: doc.description,
  });

async function ProhibitedItemsPage() {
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
        label="Before you book"
        title="Check an item in seconds."
        description="The same screening runs on every booking before payment. Test a description here first."
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ItemChecker items={items} />
          <ul className="flex flex-col gap-4">
            {(["prohibited", "restricted"] as const).map((s) => (
              <li key={s} className="flex flex-col gap-2 border-t border-slate-900/20 pt-6">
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

      <BlockSection id="the-list" tone="white" label="The list" title="What we cannot carry, and what needs review.">
        {draft ? (
          <Callout title="Not sure about an item? Ask first">
            <p>
              This list covers the rules every courier follows. Some routes and countries add their own, so we check
              every item again when you book.
            </p>
          </Callout>
        ) : null}
        <ProhibitedTable items={items} />
      </BlockSection>
    </LegalPage>
  );
}

export default withText("legal/prohibited-items", ProhibitedItemsPage);
