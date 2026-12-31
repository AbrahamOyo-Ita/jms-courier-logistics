import { Suspense } from "react";
import Link from "next/link";
import { FileJson } from "lucide-react";

import {
  API_BASE_URL,
  API_BASE_URL_IS_PLACEHOLDER,
  API_KEY_PREFIX,
  buildOpenApiDocument,
  listOperations,
  operationAnchor,
  operationsByTag,
} from "@/lib/developers/openapi";
import { getNetwork } from "@/server/network/repository";
import { Section } from "@/components/marketing/section";
import { PageHero } from "@/components/marketing/page/page-hero";
import { Callout, CtaBand, PlaceholderBadge } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { MethodBadge } from "@/components/marketing/business/method-badge";
import { OperationArticle, SchemaIndex, schemaAnchor } from "@/components/marketing/business/api-reference";
import { pageSeo, withText } from "@/server/content/page-text";

export const revalidate = 300;

export const generateMetadata = () =>
  pageSeo("business/developers/reference", {
    title: "Shipping API reference",
    eyebrow: "JMS API",
    path: "/business/developers/reference",
    description:
      "JMS API reference: every endpoint for quotes, shipments, labels, tracking and webhooks, with parameters, request and response schemas and examples. OpenAPI 3.1.",
  });

const tagId = (name: string) => `tag-${name.toLowerCase()}`;

async function ApiReferencePage() {
  const doc = buildOpenApiDocument(await getNetwork());
  const groups = operationsByTag(doc);
  const webhookOps = listOperations({ ...doc, paths: doc.webhooks });

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Business", href: "/business" },
          { name: "Developers", href: "/business/developers" },
          { name: "API reference", href: "/business/developers/reference" },
        ]}
        title="JMS API reference."
        description="Every endpoint, parameter and schema. Generated from the same OpenAPI document you can download."
        image={{
          src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
          alt: "A smartphone showing a delivery route on a map",
        }}
        actions={[
          { href: "/business/developers/openapi.json", label: "Download OpenAPI JSON" },
          { href: "/biz/developers", label: "Get API keys" },
        ]}
      />

      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-8 px-0 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-4">
        {/* Sidebar navigation */}
        <nav
          aria-label="API reference contents"
          className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100svh-7rem)] lg:self-start lg:overflow-y-auto lg:py-16"
        >
          <ul className="flex flex-col gap-5 text-sm">
            <li>
              <a href="#basics" className="font-semibold text-slate-900 hover:text-blue-700">
                Basics
              </a>
            </li>
            {groups.map((g) => (
              <li key={g.tag.name} className="flex flex-col gap-2">
                <a href={`#${tagId(g.tag.name)}`} className="font-semibold text-slate-900 hover:text-blue-700">
                  {g.tag.name}
                </a>
                <ul className="flex flex-col gap-1.5 border-l border-slate-100 pl-3">
                  {g.operations.map((o) => (
                    <li key={o.op.operationId}>
                      <a
                        href={`#${operationAnchor(o.op.operationId)}`}
                        className="flex items-center gap-2 text-slate-600 hover:text-blue-700"
                      >
                        <MethodBadge method={o.method} className="min-w-12 text-[10px]" />
                        {o.op.summary}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
            <li>
              <a href="#webhook-events" className="font-semibold text-slate-900 hover:text-blue-700">
                Webhook events
              </a>
            </li>
            <li>
              <a href="#schemas" className="font-semibold text-slate-900 hover:text-blue-700">
                Schemas
              </a>
            </li>
          </ul>
        </nav>

        <div className="min-w-0">
          {/* 2. Basics */}
          <Suspense>
            <Section id="basics" labelledBy="basics-heading" tone="white" className="lg:mx-0">
              <div className="flex flex-col gap-8">
                <SectionHeading headingId="basics-heading" label="Basics" title="Base URL, keys and conventions." />
                <Callout title="Getting keys">
                  Create test and live keys under Developers in the{" "}
                  <Link
                    href="/biz/developers"
                    className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                  >
                    business portal
                  </Link>
                  . Test keys work straight away; live keys work once JMS approves your business account.
                </Callout>
                <dl className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
                  {[
                    {
                      term: "Base URL",
                      value: (
                        <span className="flex flex-col gap-2">
                          <code className="font-mono text-sm break-all text-slate-900">{API_BASE_URL}</code>
                          {API_BASE_URL_IS_PLACEHOLDER ? (
                            <PlaceholderBadge className="w-fit">
                              [PLACEHOLDER: confirm production API host]
                            </PlaceholderBadge>
                          ) : null}
                        </span>
                      ),
                    },
                    {
                      term: "Authentication",
                      value: (
                        <>
                          <code className="font-mono text-sm text-slate-900">Authorization: Bearer &lt;key&gt;</code>.
                          Test keys start <code className="font-mono text-sm">{API_KEY_PREFIX.test}</code>, live keys{" "}
                          <code className="font-mono text-sm">{API_KEY_PREFIX.live}</code>.
                        </>
                      ),
                    },
                    {
                      term: "Money",
                      value: (
                        <>
                          Integer minor units with a currency code. See{" "}
                          <a
                            href={`#${schemaAnchor("Money")}`}
                            className="font-medium text-blue-700 underline dark:text-highlight"
                          >
                            Money
                          </a>
                          .
                        </>
                      ),
                    },
                    {
                      term: "Tracking IDs",
                      value: (
                        <>
                          <code className="font-mono text-sm text-slate-900">
                            JMS-{"{ORIGIN}"}-{"{DEST}"}-{"{6 digits}"}
                          </code>
                          , ISO 3166-1 alpha-2 country codes. See{" "}
                          <a
                            href={`#${schemaAnchor("TrackingId")}`}
                            className="font-medium text-blue-700 underline dark:text-highlight"
                          >
                            TrackingId
                          </a>
                          .
                        </>
                      ),
                    },
                  ].map((d) => (
                    <div key={d.term} className="flex flex-col gap-2 rounded-2xl border border-slate-100 p-5">
                      <dt className="font-display font-bold text-slate-900">{d.term}</dt>
                      <dd className="leading-relaxed text-slate-600">{d.value}</dd>
                    </div>
                  ))}
                </dl>
                <Button asChild variant="outline" className="w-fit">
                  <a href="/business/developers/openapi.json">
                    <FileJson aria-hidden />
                    openapi.json
                  </a>
                </Button>
              </div>
            </Section>
          </Suspense>

          {/* 3–7. One section per tag */}
          {groups.map((g, i) => (
            <Suspense key={g.tag.name}>
              <Section
                id={tagId(g.tag.name)}
                labelledBy={`${tagId(g.tag.name)}-heading`}
                tone={i % 2 ? "white" : "light"}
                className="lg:mx-0"
              >
                <div className="flex flex-col gap-10">
                  <SectionHeading
                    headingId={`${tagId(g.tag.name)}-heading`}
                    label="Endpoints"
                    title={g.tag.name}
                    description={g.tag.description}
                  />
                  {g.operations.map((entry) => (
                    <OperationArticle key={entry.op.operationId} doc={doc} entry={entry} />
                  ))}
                </div>
              </Section>
            </Suspense>
          ))}

          {/* 8. Webhook events */}
          <Suspense>
            <Section id="webhook-events" labelledBy="webhook-events-heading" tone="white" className="lg:mx-0">
              <div className="flex flex-col gap-8">
                <SectionHeading
                  headingId="webhook-events-heading"
                  label="Webhooks"
                  title="Webhook events."
                  description="JMS sends these as signed POST requests to your registered endpoints."
                />
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
                  {webhookOps.map(({ op }) => (
                    <li key={op.operationId} className="flex flex-col gap-1 rounded-2xl border border-slate-100 p-5">
                      <code className="font-mono text-sm font-semibold text-blue-700">{op.summary}</code>
                      <p className="text-sm leading-relaxed text-slate-600">{op.description}</p>
                    </li>
                  ))}
                </ul>
                <p className="text-slate-600">
                  Every event body is a{" "}
                  <a
                    href={`#${schemaAnchor("WebhookEvent")}`}
                    className="font-medium text-blue-700 underline dark:text-highlight"
                  >
                    WebhookEvent
                  </a>
                  .{" "}
                  <Link
                    href="/business/developers#webhooks"
                    className="font-medium text-blue-700 underline dark:text-highlight"
                  >
                    How to verify signatures
                  </Link>
                  .
                </p>
              </div>
            </Section>
          </Suspense>

          {/* 9. Schemas */}
          <Suspense>
            <Section id="schemas" labelledBy="schemas-heading" className="lg:mx-0">
              <div className="flex flex-col gap-10">
                <SectionHeading
                  headingId="schemas-heading"
                  label="Schemas"
                  title="Objects and types."
                  description="Shared shapes used by requests, responses and webhook events."
                />
                <SchemaIndex doc={doc} />
              </div>
            </Section>
          </Suspense>
        </div>
      </div>

      {/* 10. CTA */}
      <CtaBand
        id="reference-cta"
        title="Ready to build? Create a sandbox key."
        body="API access opens with business accounts. Tell us what you're building."
        actions={[
          { href: "/biz/developers", label: "Get API keys" },
          { href: "/business/developers", label: "Developer guide" },
        ]}
      />
    </main>
  );
}

export default withText("business/developers/reference", ApiReferencePage);
