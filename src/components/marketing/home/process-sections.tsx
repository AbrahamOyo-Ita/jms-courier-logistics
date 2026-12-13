import Link from "next/link";
import { Bike, Check, Plane, ShoppingBag, Ship, Truck, type LucideIcon } from "lucide-react";

import { HOW_IT_WORKS } from "@/content/home";
import { formatTransit } from "@/lib/network/serviceability";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Section } from "@/components/marketing/section";

/** §8 How it works. */
export function HowItWorks() {
  return (
    <Section labelledBy="how-heading" tone="white">
      <div className="flex flex-col gap-12 md:gap-16">
        <div id="how-heading">
          <SectionHeading
            eyebrow="How it works"
            title="Four steps from your door to theirs."
            highlight={["Four steps"]}
          />
        </div>
        <ol className="relative grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <span
            aria-hidden
            className="absolute top-7 right-[12%] left-[12%] hidden h-px border-t-2 border-dashed border-slate-100 lg:block"
          />
          {HOW_IT_WORKS.map((step, i) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="relative flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <span className="relative z-10 grid size-14 place-items-center rounded-full bg-blue-700 font-display text-lg font-bold text-white ring-8 ring-white">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="grid size-11 place-items-center rounded-2xl bg-slate-50 text-blue-700">
                    <Icon aria-hidden className="size-5" />
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900">{step.title}</h3>
                <p className="leading-relaxed text-slate-600">{step.body}</p>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-3">
          <Button asChild arrow size="lg">
            <Link href="/ship">Start a booking</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/legal/prohibited-items">What can I send?</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}

export type TierWindow = { min: number; max: number; placeholder: boolean } | null;

type TierRow = {
  key: string;
  name: string;
  icon: LucideIcon;
  bestFor: string;
  mode: string;
  window: TierWindow;
  windowNote?: string;
  href: string;
  cta: string;
};

/** §9 Service tiers comparison. Transit windows come from the active routes, so they are never invented. */
export function TierComparison({
  air,
  road,
  sea,
  local,
}: {
  air: TierWindow;
  road: TierWindow;
  sea: TierWindow;
  local: TierWindow;
}) {
  const rows: TierRow[] = [
    {
      key: "air",
      name: "Air Express",
      icon: Plane,
      bestFor: "Urgent parcels and documents across borders",
      mode: "Air",
      window: air,
      href: "/services/air-express",
      cta: "Ship by air",
    },
    {
      key: "road",
      name: "Road Freight",
      icon: Truck,
      bestFor: "Heavier parcels and pallets at a lower cost",
      mode: "Road",
      window: road,
      href: "/services/road-freight",
      cta: "Ship by road",
    },
    {
      key: "sea",
      name: "Sea Cargo",
      icon: Ship,
      bestFor: "Large, heavy cargo priced by volume",
      mode: "Sea",
      window: sea,
      href: "/services/sea-cargo",
      cta: "About sea cargo",
    },
    {
      key: "local",
      name: "Local Delivery",
      icon: Bike,
      bestFor: "Same-city errands and deliveries in Calabar",
      mode: "Dispatch bike or van",
      window: local,
      href: "/services/local-delivery",
      cta: "Book a rider",
    },
    {
      key: "buy",
      name: "Buy & Ship",
      icon: ShoppingBag,
      bestFor: "Shopping from overseas stores that don't ship to you",
      mode: "Air or sea, after purchase",
      window: null,
      windowNote: "Store delivery time plus the international leg",
      href: "/services/buy-and-ship",
      cta: "Start a request",
    },
  ];
  const windowText = (r: TierRow) =>
    r.window ? formatTransit(r.window.min, r.window.max) : (r.windowNote ?? "Coming soon");
  const anyPlaceholder = rows.some((r) => r.window?.placeholder);

  return (
    <Section labelledBy="tiers-heading">
      <div className="flex flex-col gap-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div id="tiers-heading">
            <SectionHeading
              eyebrow="Compare services"
              title="Pick the speed and price that fit."
              highlight={["speed and price"]}
            />
          </div>
          {anyPlaceholder ? (
            <Badge variant="placeholder">[PLACEHOLDER transit times: awaiting JMS confirmation]</Badge>
          ) : null}
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-hidden rounded-[28px] border border-slate-100 bg-white lg:block">
          <table className="w-full text-left">
            <caption className="sr-only">Comparison of JMS services</caption>
            <thead className="bg-slate-50 text-xs font-semibold tracking-[0.12em] text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-6 py-4">
                  Service
                </th>
                <th scope="col" className="px-6 py-4">
                  Best for
                </th>
                <th scope="col" className="px-6 py-4">
                  Transit mode
                </th>
                <th scope="col" className="px-6 py-4">
                  Typical transit
                </th>
                <th scope="col" className="px-6 py-4">
                  Tracking
                </th>
                <th scope="col" className="px-6 py-4">
                  Insurance
                </th>
                <th scope="col" className="px-6 py-4">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const Icon = r.icon;
                return (
                  <tr key={r.key} className="align-middle">
                    <th scope="row" className="px-6 py-5">
                      <span className="flex items-center gap-3 font-display text-base font-bold text-slate-900">
                        <span className="grid size-10 place-items-center rounded-xl bg-blue-700/8 text-blue-700">
                          <Icon aria-hidden className="size-5" />
                        </span>
                        {r.name}
                      </span>
                    </th>
                    <td className="max-w-[260px] px-6 py-5 text-sm text-slate-600">{r.bestFor}</td>
                    <td className="px-6 py-5 text-sm text-slate-900">{r.mode}</td>
                    <td className="px-6 py-5 font-mono text-sm text-slate-900">{windowText(r)}</td>
                    <td className="px-6 py-5 text-sm text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Check aria-hidden className="size-4 text-success" /> Every scan
                      </span>
                    </td>
                    <td className="px-6 py-5 text-sm text-slate-900">Optional cover</td>
                    <td className="px-6 py-5 text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link href={r.href}>{r.cta}</Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile and tablet cards */}
        <ul className="grid gap-4 md:grid-cols-2 lg:hidden">
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.key} className="flex flex-col gap-4 rounded-3xl border border-slate-100 bg-white p-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-blue-700/8 text-blue-700">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h3 className="font-display text-lg font-bold text-slate-900">{r.name}</h3>
                </div>
                <p className="text-sm text-slate-600">{r.bestFor}</p>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-slate-600">Mode</dt>
                    <dd className="font-medium text-slate-900">{r.mode}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">Typical transit</dt>
                    <dd className="font-mono font-medium text-slate-900">{windowText(r)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">Tracking</dt>
                    <dd className="font-medium text-slate-900">Every scan</dd>
                  </div>
                  <div>
                    <dt className="text-slate-600">Insurance</dt>
                    <dd className="font-medium text-slate-900">Optional cover</dd>
                  </div>
                </dl>
                <Button asChild variant="outline" className="mt-auto w-full">
                  <Link href={r.href}>{r.cta}</Link>
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
