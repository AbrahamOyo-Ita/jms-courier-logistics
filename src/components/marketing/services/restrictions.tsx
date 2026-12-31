import Link from "next/link";
import {
  Apple,
  Ban,
  Banknote,
  Bike,
  ClipboardCheck,
  Droplets,
  FileWarning,
  Flame,
  PackageX,
  Pill,
  ScanSearch,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { XRay } from "./scenes";

/** The first line that matches gives a restriction its icon. The words carry the meaning. */
const SIGNS: [RegExp, LucideIcon][] = [
  [/illegal goods|weapons|counterfeit/i, Ban],
  [/dangerous|flammable|explosive/i, Flame],
  [/perishable|live animals/i, Apple],
  [/medicine|cosmetic/i, Pill],
  [/batter|perfume|aerosol|liquid/i, Droplets],
  [/cash|jewel/i, Banknote],
  [/permit|licence|import rules/i, FileWarning],
  [/motorbike/i, Bike],
  [/screen/i, ScanSearch],
  [/value|declared|described|packing list/i, ClipboardCheck],
];
export const restrictionSign = (text: string) => SIGNS.find(([re]) => re.test(text))?.[1] ?? PackageX;

/** What cannot travel, beside a parcel under the X-ray. The beam crosses it as the reader scrolls. */
export function Restrictions({
  id,
  label,
  title,
  description,
  items,
}: {
  id: string;
  label: string;
  title: string;
  description: string;
  items: string[];
}) {
  return (
    <Section id={id} labelledBy={`${id}-heading`} tone="dark" className="md:py-16">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        <div className="xray-panel relative overflow-hidden rounded-[28px] border border-white/12 bg-[#091534] lg:order-2 lg:rounded-[32px]">
          <XRay className="w-full" />
        </div>
        <div className="flex flex-col gap-7">
          <SectionHeading
            headingId={`${id}-heading`}
            label={label}
            title={title}
            description={description}
            tone="dark"
            layout="stack"
          />
          <ul className="flex flex-col divide-y divide-white/15 border-y border-white/15">
            {items.map((text) => {
              const Icon = restrictionSign(text);
              return (
                <li key={text} className="flex items-start gap-4 py-3.5 leading-snug text-white/90">
                  <Icon aria-hidden strokeWidth={1.75} className="size-6 shrink-0 text-gold-400" />
                  {text}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="gold" arrow>
              <Link href="/legal/prohibited-items">See the full prohibited list</Link>
            </Button>
            <Button asChild variant="glass">
              <Link href="/contact">Ask about an item</Link>
            </Button>
          </div>
        </div>
      </div>
    </Section>
  );
}
