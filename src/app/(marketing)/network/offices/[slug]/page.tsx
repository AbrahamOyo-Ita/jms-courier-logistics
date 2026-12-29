import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CreditCard,
  Handshake,
  Headphones,
  Mail,
  PackageCheck,
  PackageSearch,
  Phone,
  Printer,
  Scale,
} from "lucide-react";

import { brand, isPlaceholder, siteUrl } from "@/lib/config/brand";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { showPlaceholders } from "@/lib/content/visibility";
import { buildRouteRows } from "@/lib/network-pages/routes";
import { officeLocalBusinessJsonLd } from "@/lib/network-pages/offices";
import { getNetwork, getOffices } from "@/server/network/repository";
import { BelowFold } from "@/components/marketing/page/below-fold";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import {
  BlockSection,
  ChecklistColumns,
  CtaBand,
  FaqSection,
  FeatureGrid,
  PlaceholderBadge,
  SimpleTable,
  SplitFeature,
} from "@/components/marketing/page/blocks";
import { OfficeCard } from "@/components/marketing/network/office-card";
import { Button } from "@/components/ui/button";

export const revalidate = 300;
// Offices added in /admin/settings/offices render on first visit; unknown slugs 404 in load().
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getOffices()).map((o) => ({ slug: o.slug }));
}

async function load(slug: string) {
  const [offices, net] = await Promise.all([getOffices(), getNetwork()]);
  const office = offices.find((o) => o.slug === slug);
  if (!office) return null;
  const city = net.cities.find((c) => c.id === office.cityId);
  return { office, city, net };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return {};
  return pageMetadata({
    title: data.office.name,
    eyebrow: "JMS office",
    path: `/network/offices/${slug}`,
    description: `${data.office.name}: address, directions, opening hours, services and the routes you can book from ${data.city?.name ?? "this city"}.`,
  });
}

const SERVICES = [
  {
    icon: PackageCheck,
    title: "Parcel drop-off",
    body: "Hand in parcels booked online. Staff scan them and your tracking starts straight away.",
  },
  {
    icon: Scale,
    title: "Weighing and measuring",
    body: "Your parcel is weighed and measured so the price is confirmed against its real size.",
  },
  {
    icon: Printer,
    title: "Labels and documents",
    body: "Get your shipping label and, for international parcels, help with the commercial invoice.",
  },
  {
    icon: CreditCard,
    title: "Payment help",
    body: "Questions about a payment or a wallet top-up, answered in person.",
  },
  {
    icon: PackageSearch,
    title: "Tracking and claims",
    body: "Bring your tracking ID and the team will check its latest scan or help you start a claim.",
  },
  {
    icon: Handshake,
    title: "Business and partner enquiries",
    body: "Talk about a business account, or about joining JMS as a rider or partner company.",
  },
];

export default async function OfficePage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { office, city, net } = data;
  const placeholders = showPlaceholders();
  const outbound = buildRouteRows(net).filter((r) => r.originCityId === office.cityId);
  const destinations = new Set(outbound.map((r) => r.destinationCityId)).size;
  const phone = brand.contact.phone;
  const cityName = city?.name ?? "this city";

  const faqs = [
    {
      question: `Can I drop off a parcel at ${office.name} without booking?`,
      answer:
        "Book online first so your price and tracking ID are ready, then hand the parcel in. If you need help booking, the team at the office can guide you.",
    },
    {
      question: "Can I pay at the office?",
      answer:
        "Bookings are paid online when you book. Paying in person at offices has not been confirmed yet, so please pay online for now. The team can still help with questions about a payment, a refund or your wallet.",
    },
    {
      question: `Which routes can I send on from ${cityName}?`,
      answer: `There ${outbound.length === 1 ? "is" : "are"} ${outbound.length} active route${outbound.length === 1 ? "" : "s"} from ${cityName} to ${destinations} destination${destinations === 1 ? "" : "s"}. The table on this page lists them, and the quote form only offers routes that are open.`,
    },
    {
      question: "What can't I send?",
      answer:
        "Dangerous goods, illegal items and anything on our prohibited items list cannot be accepted. Every item description is screened before payment. Read the full list before you pack.",
    },
  ];

  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <JsonLd data={officeLocalBusinessJsonLd(siteUrl(), office, city)} />

      {/* 1. Hero */}
      <PageHero
        size="compact"
        crumbs={[
          { name: "Network", href: "/network" },
          { name: office.name, href: `/network/offices/${office.slug}` },
        ]}
        eyebrow="JMS office"
        title={office.name}
        highlight={city ? [city.name] : undefined}
        description="One of the places to meet the JMS team in person. Our operations are run centrally, so you get the same service and tracking here as anywhere on the network."
        image={{
          src: "/images/hero/warehouse-operations-in-golden-light.jpg",
          alt: "Parcels being sorted in a warehouse in warm light",
        }}
        actions={[{ href: "#visit", label: "Address and hours" }]}
      />

      {/* 2. Address, hours, directions */}
      <Suspense fallback={<BelowFold />}>
        <SplitFeature
          id="visit"
          tone="white"
          eyebrow="Visit us"
          title="Address, hours and directions."
          highlight={["directions"]}
          body={
            <>
              <p>
                Bring your parcel, your booking or your tracking ID. Use the directions link to open the route in Google
                Maps on your phone.
              </p>
              <p className="text-base">
                Landmarks and parking:{" "}
                <PlaceholderBadge>[PLACEHOLDER: nearby landmark and parking notes]</PlaceholderBadge>
              </p>
            </>
          }
          aside={
            <OfficeCard
              office={office}
              city={city}
              showPlaceholderLabel={placeholders}
              detailLink={false}
              className="bg-slate-50"
            />
          }
        />
      </Suspense>

      {/* 3. Opening hours */}
      <Suspense>
        <BlockSection
          id="hours"
          eyebrow="Opening hours"
          title="When the office is open."
          highlight={["open"]}
          description="Hours are confirmed by JMS before they are published. Call ahead on public holidays."
        >
          <SimpleTable
            caption={`Opening hours for ${office.name}`}
            columns={["Day", "Hours"]}
            rows={["Monday to Friday", "Saturday", "Sunday and public holidays"].map((d) => ({
              key: d,
              cells: [d, office.hours ?? <PlaceholderBadge key="h">[PLACEHOLDER: hours]</PlaceholderBadge>],
            }))}
          />
        </BlockSection>
      </Suspense>

      {/* 4. Services */}
      <Suspense>
        <FeatureGrid
          id="services"
          tone="white"
          eyebrow="Services here"
          title="What you can do at this office."
          highlight={["at this office"]}
          items={SERVICES}
          footer={
            placeholders ? (
              <PlaceholderBadge className="w-fit">
                [PLACEHOLDER: confirm the services offered at this office]
              </PlaceholderBadge>
            ) : null
          }
        />
      </Suspense>

      {/* 5. Routes from this city */}
      <Suspense>
        <BlockSection
          id="routes"
          eyebrow="Routes from here"
          title={`Where you can send from ${cityName}.`}
          highlight={[cityName]}
          description="Active routes only. Sample prices are for a 1 kg parcel and are confirmed when the parcel is weighed."
        >
          {outbound.length ? (
            <SimpleTable
              caption={`Active routes from ${cityName}`}
              columns={["Destination", "Service", "Typical transit", "1 kg sample price"]}
              rows={outbound.map((r) => ({
                key: r.id,
                cells: [
                  `${r.destinationCity}${r.international ? `, ${r.destinationCountryName}` : ""}`,
                  r.tierLabel,
                  r.transit,
                  r.samplePrice ? (
                    <span key="p" className="font-mono text-slate-900">
                      {r.samplePrice}
                    </span>
                  ) : (
                    "Priced per cubic metre"
                  ),
                ],
              }))}
            />
          ) : (
            <p className="rounded-[24px] bg-white p-6 text-slate-600">No routes start from {cityName} yet.</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="primary" arrow>
              <Link href="/ship">Get a quote</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/network#routes">All routes</Link>
            </Button>
            {placeholders && outbound.some((r) => r.placeholder) ? (
              <PlaceholderBadge>[PLACEHOLDER: rates and transit times awaiting JMS sign-off]</PlaceholderBadge>
            ) : null}
          </div>
        </BlockSection>
      </Suspense>

      {/* 6. Before you come */}
      <Suspense>
        <ChecklistColumns
          id="before-you-come"
          tone="white"
          eyebrow="Before you come"
          title="Make your drop-off quick."
          highlight={["quick"]}
          columns={[
            {
              title: "Bring",
              items: [
                "Your booking confirmation or tracking ID",
                "The parcel packed and sealed, with the label if you printed it",
                "A valid ID for international shipments",
                "Invoices or receipts for goods going abroad",
              ],
            },
            {
              title: "Don't bring",
              kind: "dont",
              items: [
                "Items on the prohibited items list",
                "Unsealed or loosely packed parcels",
                "Liquids that are not sealed and leak-proof",
                "Contents you have not declared on the booking",
              ],
            },
          ]}
          footer={
            <p className="text-slate-600">
              Check the{" "}
              <Link href="/legal/prohibited-items" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
                prohibited items list
              </Link>{" "}
              before you pack.
            </p>
          }
        />
      </Suspense>

      {/* 7. Contact */}
      <Suspense>
        <BlockSection
          id="contact"
          eyebrow="Contact"
          title="Questions before you visit?"
          highlight={["before you visit"]}
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
            <li className="flex flex-col gap-2 rounded-[24px] border border-slate-100 bg-white p-6">
              <Phone aria-hidden className="size-6 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Call</h3>
              {isPlaceholder(phone) ? (
                <PlaceholderBadge>[PLACEHOLDER: phone]</PlaceholderBadge>
              ) : (
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                  className="font-mono text-blue-700 underline-offset-4 hover:underline"
                >
                  {phone}
                </a>
              )}
            </li>
            <li className="flex flex-col gap-2 rounded-[24px] border border-slate-100 bg-white p-6">
              <Mail aria-hidden className="size-6 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Email</h3>
              <a
                href={`mailto:${brand.contact.email}`}
                className="break-all text-blue-700 underline-offset-4 hover:underline"
              >
                {brand.contact.email}
              </a>
            </li>
            <li className="flex flex-col gap-2 rounded-[24px] border border-slate-100 bg-white p-6">
              <Headphones aria-hidden className="size-6 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Message</h3>
              <Link href="/contact#contact-form" className="text-blue-700 underline-offset-4 hover:underline">
                Use the contact form
              </Link>
            </li>
          </ul>
        </BlockSection>
      </Suspense>

      {/* 8. FAQ */}
      <Suspense>
        <FaqSection
          id="office-faq"
          tone="white"
          eyebrow="Office FAQ"
          title="Visiting the office."
          highlight={["office"]}
          faqs={faqs}
        />
      </Suspense>

      {/* 9. CTA */}
      <CtaBand
        id="office-cta"
        title="Book online, drop off in minutes."
        highlight="drop off in minutes."
        body={brand.tagline}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/network", label: "See the network" },
        ]}
      />
    </main>
  );
}
