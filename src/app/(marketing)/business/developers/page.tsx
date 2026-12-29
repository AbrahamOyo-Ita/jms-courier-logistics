import { Suspense } from "react";
import Link from "next/link";
import {
  BookOpen,
  Braces,
  FileJson,
  FlaskConical,
  KeyRound,
  Package,
  Rocket,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";

import { pageMetadata } from "@/lib/seo/page-metadata";
import { formatMoney } from "@/lib/pricing/engine";
import {
  API_BASE_URL,
  API_BASE_URL_IS_PLACEHOLDER,
  RATE_LIMIT_PER_MINUTE,
  API_ERRORS,
  API_KEY_PREFIX,
  buildOpenApiDocument,
  EXAMPLE_WEBHOOK_PAYLOAD,
  listOperations,
  operationAnchor,
  WEBHOOK_EVENTS,
} from "@/lib/developers/openapi";
import { QUOTE_AND_TRACK_SAMPLES, WEBHOOK_VERIFY_SAMPLE } from "@/lib/developers/samples";
import { getNetwork } from "@/server/network/repository";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  Callout,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SimpleTable,
} from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";
import { CodeBlock, CodeTabs, CopyButton } from "@/components/marketing/business/code-tabs";
import { MethodBadge } from "@/components/marketing/business/method-badge";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Developers and API",
  eyebrow: "JMS API",
  path: "/business/developers",
  description:
    "Build JMS shipping into your store or system: quotes, shipments, labels, tracking and webhooks over a REST API with test and live keys. Create sandbox keys in your business account.",
});

const FAQS = [
  {
    question: "When can I use the JMS API?",
    answer:
      "Now. Open a business account, then create a test key under Developers in the business portal. Test keys use the sandbox: no real pickups and no charges. Live keys work once JMS approves your business account (KYB).",
  },
  {
    question: "Is there a cost to use the API?",
    answer:
      "You pay for the shipments you book, at your account's rates. Test mode never books real shipments or charges your wallet.",
  },
  {
    question: "Why are amounts integers?",
    answer:
      "Money is always sent as a whole number of minor units with a currency code, so there are no rounding errors. 150000 with currency NGN means ₦1,500.00, and 4500 with GHS means GH₵45.00.",
  },
  {
    question: "Can I choose my own tracking IDs?",
    answer:
      "No. JMS issues one tracking ID per shipment at booking, in the format JMS-{origin country}-{destination country}-{6 digits}, and it never changes. Put your own order number in the reference field.",
  },
  {
    question: "What happens if I book a route you don't serve?",
    answer:
      "Nothing is booked or charged. The API returns 422 with the code route_not_serviceable. Create a quote first to see which services are open between two cities.",
  },
  {
    question: "How do I avoid booking the same order twice?",
    answer:
      "Send an Idempotency-Key header with every create or cancel request. If the network drops and you retry with the same key, you get the first result back instead of a second shipment.",
  },
];

export default async function DevelopersPage() {
  const doc = buildOpenApiDocument(await getNetwork());
  const ops = listOperations(doc);
  const errorSample = JSON.stringify(
    {
      error: {
        code: "route_not_serviceable",
        message: "No active route for this origin, destination and service tier. Nothing was booked.",
        requestId: "req_01HZX7C3V8",
      },
    },
    null,
    2,
  );
  const payload = JSON.stringify(EXAMPLE_WEBHOOK_PAYLOAD, null, 2);

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      {/* 1. Hero */}
      <PageHero
        crumbs={[
          { name: "Business", href: "/business" },
          { name: "Developers", href: "/business/developers" },
        ]}
        eyebrow="JMS API"
        title="Build shipping into your store."
        highlight={["your store."]}
        description="Quotes, shipments, labels, tracking and webhooks over a simple REST API. Create a sandbox key in your business account and start building today."
        image={{
          src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
          alt: "A smartphone showing a delivery route on a map",
        }}
        actions={[
          { href: "/biz/developers", label: "Get API keys" },
          { href: "/business/developers/reference", label: "API reference" },
        ]}
      />

      {/* 2. Overview */}
      <Suspense fallback={<BelowFold />}>
        <BlockSection
          id="overview"
          tone="white"
          eyebrow="API overview"
          title="One API for every route JMS serves."
          highlight={["every route"]}
          description="The same engine that prices and tracks shipments on jmslogistics.com, available to your own systems."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <SimpleTable
              caption="JMS API at a glance"
              columns={["", "Details"]}
              rows={[
                {
                  key: "base",
                  cells: [
                    "Base URL",
                    <span key="b" className="flex flex-col gap-2">
                      <code className="font-mono text-sm break-all text-slate-900">{API_BASE_URL}</code>
                      {API_BASE_URL_IS_PLACEHOLDER ? (
                        <PlaceholderBadge className="w-fit">
                          [PLACEHOLDER: confirm production API host]
                        </PlaceholderBadge>
                      ) : null}
                    </span>,
                  ],
                },
                { key: "fmt", cells: ["Format", "JSON over HTTPS. Labels download as PDF."] },
                { key: "auth", cells: ["Authentication", "API key as a Bearer token. Separate test and live keys."] },
                {
                  key: "money",
                  cells: [
                    "Money",
                    <>
                      Integer minor units (kobo, pesewas) with a currency code, for example{" "}
                      <code className="font-mono text-sm text-slate-900">{`{ "amount": 150000, "currency": "NGN" }`}</code>{" "}
                      = {formatMoney(150000, "NGN")}. Never floats.
                    </>,
                  ],
                },
                {
                  key: "tid",
                  cells: [
                    "Tracking IDs",
                    <>
                      <code className="font-mono text-sm text-slate-900">
                        {"JMS-{ORIGIN_ISO2}-{DEST_ISO2}-{6 digits}"}
                      </code>
                      , for example <code className="font-mono text-sm text-slate-900">JMS-NG-GH-000125</code>. Issued
                      once at booking, never changed.
                    </>,
                  ],
                },
                { key: "idem", cells: ["Retries", "Idempotency-Key header on every create and cancel request."] },
                {
                  key: "ver",
                  cells: ["Versioning", "The version is in the path (/v1). Breaking changes get a new version."],
                },
              ]}
            />
            <div className="flex flex-col gap-4">
              <Callout title="Test first, then go live">
                Create a test key under Developers in the business portal. Sandbox bookings are free and never collected.
                Live keys book and pay from your business wallet or credit line once JMS approves your account.
              </Callout>
              <Callout title="Same rules as the website">
                Every booking must match an active route (origin city, destination city and service). Every item
                description is screened against the prohibited goods list before a shipment is created.
              </Callout>
              <div className="flex flex-wrap gap-3">
                <Button asChild arrow>
                  <Link href="/business/developers/reference">Read the reference</Link>
                </Button>
                <Button asChild variant="outline">
                  <a href="/business/developers/openapi.json">
                    <FileJson aria-hidden />
                    OpenAPI 3.1 spec
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </BlockSection>
      </Suspense>

      {/* 3. Authentication */}
      <Suspense>
        <BlockSection
          id="authentication"
          eyebrow="Authentication"
          title="API keys, with a safe test mode."
          highlight={["safe test mode"]}
          description="Create keys in your business dashboard under Developers. Keep them on your server, never in an app or web page."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
            {[
              {
                icon: FlaskConical,
                title: "Test mode",
                prefix: API_KEY_PREFIX.test,
                body: "Quotes use real routes and rates, but shipments are not collected and nothing is charged. Webhooks fire with mode “test”.",
              },
              {
                icon: Rocket,
                title: "Live mode",
                prefix: API_KEY_PREFIX.live,
                body: "Books real shipments, paid from your wallet or credit line. Live keys are issued after your business is verified.",
              },
            ].map((m) => (
              <div key={m.title} className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-white p-6">
                <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
                  <m.icon aria-hidden className="size-6" />
                </span>
                <h3 className="font-display text-xl font-bold text-slate-900">{m.title}</h3>
                <p className="text-slate-600">
                  Keys start with <code className="font-mono text-sm font-semibold text-slate-900">{m.prefix}</code>
                </p>
                <p className="leading-relaxed text-slate-600">{m.body}</p>
              </div>
            ))}
          </div>
          <div className="relative min-w-0 overflow-hidden rounded-[24px] bg-navy-950">
            <CopyButton text={`Authorization: Bearer ${API_KEY_PREFIX.test}xxxxxxxxxxxxxxxx`} label="Copy header" />
            <CodeBlock language="http" code={`Authorization: Bearer ${API_KEY_PREFIX.test}xxxxxxxxxxxxxxxx`} />
          </div>
        </BlockSection>
      </Suspense>

      {/* 4. Core endpoints */}
      <Suspense>
        <BlockSection
          id="endpoints"
          tone="white"
          eyebrow="Core endpoints"
          title="Quotes, shipments, labels, tracking and webhooks."
          highlight={["tracking"]}
        >
          <SimpleTable
            caption="JMS API endpoints"
            columns={["Endpoint", "Group", "What it does"]}
            rows={ops.map(({ method, path, op }) => ({
              key: op.operationId,
              cells: [
                <Link
                  key="e"
                  href={`/business/developers/reference#${operationAnchor(op.operationId)}`}
                  className="flex flex-wrap items-center gap-2 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <MethodBadge method={method} />
                  <code className="font-mono text-sm break-all">{path}</code>
                </Link>,
                op.tags[0],
                op.summary,
              ],
            }))}
          />
        </BlockSection>
      </Suspense>

      {/* 5. Code samples */}
      <Suspense>
        <BlockSection
          id="code-samples"
          eyebrow="Code samples"
          title="Your first quote in a few lines."
          highlight={["a few lines"]}
          description="Get a quote from Accra to Lagos, then track a shipment. Swap in your test key and run it."
        >
          <CodeTabs samples={QUOTE_AND_TRACK_SAMPLES} label="Programming language" />
        </BlockSection>
      </Suspense>

      {/* 6. Webhooks */}
      <Suspense>
        <BlockSection
          id="webhooks"
          tone="dark"
          eyebrow="Webhooks"
          title="Know the moment a parcel moves."
          highlight={["the moment"]}
          description="Register an HTTPS endpoint and choose events. We send a signed POST for each one. Reply with any 2xx status within 10 seconds; failed deliveries are retried."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
            <ul className="flex flex-col divide-y divide-white/10 rounded-[24px] border border-white/10 bg-white/5">
              {WEBHOOK_EVENTS.map((e) => (
                <li key={e.type} className="flex flex-col gap-1 p-5">
                  <code className="font-mono text-sm font-semibold text-gold-400">{e.type}</code>
                  <p className="text-white/75">{e.description}</p>
                </li>
              ))}
            </ul>
            <div className="flex min-w-0 flex-col gap-4">
              <h3 className="font-display text-lg font-bold text-white">Sample payload</h3>
              <div className="relative min-w-0 overflow-hidden rounded-[24px] border border-white/10 bg-navy-950">
                <CopyButton text={payload} label="Copy sample payload" />
                <CodeBlock language="json" code={payload} />
              </div>
              <h3 className="font-display text-lg font-bold text-white">Verify the signature</h3>
              <p className="text-white/75">
                Each request carries an <code className="font-mono text-sm text-white">X-JMS-Signature</code> header.
                Check it with your endpoint&apos;s secret before trusting the body, and use the event{" "}
                <code className="font-mono text-sm text-white">id</code> to ignore duplicates.
              </p>
              <div className="relative min-w-0 overflow-hidden rounded-[24px] border border-white/10 bg-navy-950">
                <CopyButton text={WEBHOOK_VERIFY_SAMPLE} label="Copy verification sample" />
                <CodeBlock language="javascript" code={WEBHOOK_VERIFY_SAMPLE} />
              </div>
            </div>
          </div>
        </BlockSection>
      </Suspense>

      {/* 7. Rate limits and errors */}
      <Suspense>
        <BlockSection
          id="errors"
          eyebrow="Rate limits and errors"
          title="Predictable errors, every time."
          highlight={["Predictable"]}
          description="Every error has the same shape: a stable code you can program against, a readable message and a request ID for support."
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <SimpleTable
              caption="API error codes"
              columns={["Status", "Code", "Meaning"]}
              rows={API_ERRORS.map((e) => ({
                key: e.code,
                cells: [
                  <span key="s" className="font-mono">
                    {e.status}
                  </span>,
                  <code key="c" className="font-mono text-sm text-slate-900">
                    {e.code}
                  </code>,
                  e.meaning.replace(/`/g, ""),
                ],
              }))}
            />
            <div className="flex min-w-0 flex-col gap-4">
              <div className="relative min-w-0 overflow-hidden rounded-[24px] bg-navy-950">
                <CopyButton text={errorSample} label="Copy error sample" />
                <CodeBlock language="json" code={errorSample} />
              </div>
              <div className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
                <h3 className="font-display text-lg font-bold text-slate-900">Rate limits</h3>
                <p className="leading-relaxed text-slate-600">
                  Each key can make {RATE_LIMIT_PER_MINUTE} requests a minute. Every response includes{" "}
                  <code className="font-mono text-sm text-slate-900">X-RateLimit-Limit</code>,{" "}
                  <code className="font-mono text-sm text-slate-900">X-RateLimit-Remaining</code> and{" "}
                  <code className="font-mono text-sm text-slate-900">X-RateLimit-Reset</code>. Over the limit you get{" "}
                  <code className="font-mono text-sm text-slate-900">429</code> with a{" "}
                  <code className="font-mono text-sm text-slate-900">Retry-After</code> header.
                </p>
              </div>
            </div>
          </div>
        </BlockSection>
      </Suspense>

      {/* 8. SDK and plugin roadmap */}
      <Suspense>
        <FeatureGrid
          id="roadmap"
          tone="white"
          eyebrow="SDKs and plugins"
          title="What's available, and what's next."
          highlight={["what's next"]}
          columns={4}
          items={[
            {
              icon: Braces,
              title: "OpenAPI 3.1 spec",
              tag: "Available",
              body: "Generate a client in your language with any OpenAPI tool, or import it into Postman or Insomnia.",
              href: "/business/developers/openapi.json",
            },
            {
              icon: ShoppingBag,
              title: "Shopify app",
              tag: "Coming soon",
              body: "Book JMS shipments from Shopify orders and send tracking links to your customers.",
            },
            {
              icon: ShoppingCart,
              title: "WooCommerce plugin",
              tag: "Coming soon",
              body: "Live JMS rates at checkout and one-click booking from WordPress.",
            },
            {
              icon: Package,
              title: "Official SDKs",
              tag: "Planned",
              body: "Tell us which language you use when you request sandbox access. It helps us decide what to build first.",
            },
          ]}
        />
      </Suspense>

      {/* 9. FAQ */}
      <Suspense>
        <FaqSection
          id="developer-faq"
          eyebrow="Developer questions"
          title="Before you start building."
          highlight={["start building"]}
          faqs={FAQS}
        />
      </Suspense>

      {/* 10. Docs links */}
      <Suspense>
        <FeatureGrid
          id="docs"
          eyebrow="Documentation"
          title="Everything in one place."
          highlight={["one place"]}
          items={[
            {
              icon: BookOpen,
              title: "API reference",
              body: "Every endpoint with its parameters, request and response schemas, and examples.",
              href: "/business/developers/reference",
            },
            {
              icon: FileJson,
              title: "OpenAPI JSON",
              body: "The machine-readable spec behind the reference.",
              href: "/business/developers/openapi.json",
            },
            {
              icon: KeyRound,
              title: "Business accounts",
              body: "API keys come with a verified JMS business account.",
              href: "/business",
            },
          ]}
        />
      </Suspense>

      {/* 11. Sandbox CTA */}
      <CtaBand
        id="sandbox-cta"
        title="Ready to build? Create a sandbox key."
        highlight="Create a sandbox key."
        body="Open a business account, create a test key under Developers and book sandbox shipments in minutes. Go live once JMS approves your account."
        actions={[
          { href: "/biz/developers", label: "Get API keys" },
          { href: "/business/developers/reference", label: "API reference" },
        ]}
      />
    </main>
  );
}
