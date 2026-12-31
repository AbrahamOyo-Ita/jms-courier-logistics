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
import { showPlaceholders } from "@/lib/content/visibility";
import { buildRouteRows } from "@/lib/network-pages/routes";
import { officeLocalBusinessJsonLd } from "@/lib/network-pages/offices";
import { getNetwork, getOffices } from "@/server/network/repository";
import { Part } from "@/components/marketing/page/part";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/page/page-hero";
import { WhenKnown } from "@/components/marketing/placeholder-values";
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
import { fill } from "@/lib/cms/fill";
import { pageSeo, pageText, withText } from "@/server/content/page-text";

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
  return pageSeo("network/office", {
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

async function OfficePage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { office, city, net } = data;
  const placeholders = showPlaceholders();
  const outbound = buildRouteRows(net).filter((r) => r.originCityId === office.cityId);
  const destinations = new Set(outbound.map((r) => r.destinationCityId)).size;
  const phone = brand.contact.phone;
  const cityName = city?.name ?? "this city";
  const t = await pageText("network/office");
  const here = { office: office.name, city: cityName, routes: outbound.length, places: destinations };

  const faqs = [
    {
      question: fill(t("Can I drop off a parcel at {office} without booking?"), here),
      answer:
        "Book online first so your price and tracking ID are ready, then hand the parcel in. If you need help booking, the team at the office can guide you.",
    },
    {
      question: "Can I pay at the office?",
      answer:
        "Bookings are paid online when you book. Paying in person at offices has not been confirmed yet, so please pay online for now. The team can still help with questions about a payment, a refund or your wallet.",
    },
    {
      question: fill(t("Which routes can I send on from {city}?"), here),
      answer: fill(
        t(
          "Active routes from {city}: {routes}, to {places} destinations. The table on this page lists them, and the quote form only offers routes that are open.",
        ),
        here,
      ),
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
        title={office.name}
        description="One of the places to meet the JMS team in person. Our operations are run centrally, so you get the same service and tracking here as anywhere on the network."
        image={{
          src: "/images/hero/warehouse-operations-in-golden-light.jpg",
          alt: "Parcels being sorted in a warehouse in warm light",
        }}
        actions={[{ href: "#visit", label: "Address and hours" }]}
      />

      {/* 2. Address, hours, directions */}
      <Part first>
        <SplitFeature
          id="visit"
          tone="white"
          label="Visit us"
          title="Address, hours and directions."
          body={
            <>
              <p>
                Bring your parcel, your booking or your tracking ID. Use the directions link to open the route in Google
                Maps on your phone.
              </p>
              <WhenKnown token="[PLACEHOLDER: nearby landmark and parking notes]">
                <p className="text-base">
                  Landmarks and parking:{" "}
                  <PlaceholderBadge>[PLACEHOLDER: nearby landmark and parking notes]</PlaceholderBadge>
                </p>
              </WhenKnown>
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
      </Part>

      {/* 3. Opening hours */}
      <Part>
        <BlockSection
          id="hours"
          label="Opening hours"
          title="When the office is open."
          description="Hours are confirmed by JMS before they are published. Call ahead on public holidays."
        >
          <SimpleTable
            caption={fill(t("Opening hours for {office}"), here)}
            columns={["Day", "Hours"]}
            rows={["Monday to Friday", "Saturday", "Sunday and public holidays"].map((d) => ({
              key: d,
              cells: [d, office.hours ?? <PlaceholderBadge key="h">[PLACEHOLDER: hours]</PlaceholderBadge>],
            }))}
          />
        </BlockSection>
      </Part>

      {/* 4. Services */}
      <Part>
        <FeatureGrid
          id="services"
          tone="white"
          label="Services here"
          title="What you can do at this office."
          items={SERVICES}
          footer={
            placeholders ? (
              <PlaceholderBadge className="w-fit">
                [PLACEHOLDER: confirm the services offered at this office]
              </PlaceholderBadge>
            ) : null
          }
        />
      </Part>

      {/* 5. Routes from this city */}
      <Part>
        <BlockSection
          id="routes"
          label="Routes from here"
          title={fill(t("Where you can send from {city}."), here)}
          description="Active routes only. Prices are for a parcel of 1 kg and are confirmed when the parcel is weighed."
        >
          {outbound.length ? (
            <SimpleTable
              caption={fill(t("Active routes from {city}"), here)}
              columns={["Destination", "Service", "Typical transit", "Price for 1 kg"]}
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
            <p className="rounded-3xl bg-white p-6 text-slate-600">No routes start from {cityName} yet.</p>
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
      </Part>

      {/* 6. Before you come */}
      <Part>
        <ChecklistColumns
          id="before-you-come"
          tone="white"
          label="Before you come"
          title="Make your drop-off quick."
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
              <Link
                href="/legal/prohibited-items"
                className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
              >
                prohibited items list
              </Link>{" "}
              before you pack.
            </p>
          }
        />
      </Part>

      {/* 7. Contact */}
      <Part>
        <BlockSection id="contact" label="Contact" title="Questions before you visit?">
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 md:grid-cols-3">
            <li className="flex flex-col gap-2 border-t border-slate-900/20 pt-6">
              <Phone aria-hidden className="size-6 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Call</h3>
              {isPlaceholder(phone) ? (
                <PlaceholderBadge>[PLACEHOLDER: phone]</PlaceholderBadge>
              ) : (
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                  className="font-mono text-blue-700 transition-colors hover:text-slate-900"
                >
                  {phone}
                </a>
              )}
            </li>
            <li className="flex flex-col gap-2 border-t border-slate-900/20 pt-6">
              <Mail aria-hidden className="size-6 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Email</h3>
              <a
                href={`mailto:${brand.contact.email}`}
                className="break-all text-blue-700 transition-colors hover:text-slate-900"
              >
                {brand.contact.email}
              </a>
            </li>
            <li className="flex flex-col gap-2 border-t border-slate-900/20 pt-6">
              <Headphones aria-hidden className="size-6 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Message</h3>
              <Link href="/contact#contact-form" className="text-blue-700 transition-colors hover:text-slate-900">
                Use the contact form
              </Link>
            </li>
          </ul>
        </BlockSection>
      </Part>

      {/* 8. FAQ */}
      <Part>
        <FaqSection id="office-faq" tone="white" label="Office FAQ" title="Visiting the office." faqs={faqs} />
      </Part>

      {/* 9. CTA */}
      <CtaBand
        id="office-cta"
        title="Book online, drop off in minutes."
        body={brand.tagline}
        actions={[
          { href: "/ship", label: "Get a quote" },
          { href: "/network", label: "See the network" },
        ]}
      />
    </main>
  );
}

export default withText("network/office", OfficePage);
