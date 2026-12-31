import { cn } from "@/lib/utils";
import type { IconCard } from "@/content/services/types";
import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { SentObject } from "./iso";

/** Four panels, four colours: the first leads, the others fit beside it. */
const PANELS = [
  {
    panel: "bg-blue-700 text-white",
    quiet: "text-white/85",
    a: "gold",
    b: "white",
    place: "lg:col-span-4 lg:row-span-2",
  },
  { panel: "bg-gold-400 text-navy-950", quiet: "text-navy-950/80", a: "blue", b: "white", place: "lg:col-span-6" },
  { panel: "bg-white text-slate-900", quiet: "text-slate-600", a: "blue", b: "gold", place: "lg:col-span-3" },
  { panel: "bg-navy-950 text-white", quiet: "text-white/80", a: "gold", b: "blue", place: "lg:col-span-3" },
] as const;

/** Who a service is for, each shown by what they send. The object lifts when it is pointed at. */
export function AudiencePanels({
  id,
  label,
  title,
  items,
}: {
  id: string;
  label: string;
  title: string;
  items: IconCard[];
}) {
  return (
    <Section id={id} labelledBy={`${id}-heading`} className="md:py-16">
      <div className="flex flex-col gap-7 md:gap-9">
        <SectionHeading headingId={`${id}-heading`} label={label} title={title} layout="stack" />
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 md:gap-4 lg:auto-rows-[minmax(clamp(232px,30svh,284px),1fr)] lg:grid-cols-10">
          {items.map((it, i) => {
            const { panel, quiet, a, b, place } = PANELS[i % PANELS.length]!;
            const lead = i === 0;
            const wide = i === 1;
            return (
              <li
                key={it.title}
                className={cn(
                  "group relative isolate flex min-h-[164px] flex-col overflow-hidden rounded-[28px] p-5 sm:min-h-[300px] md:p-7 lg:min-h-0",
                  panel,
                  place,
                  lead && "lg:justify-end lg:p-9",
                )}
              >
                <SentObject
                  icon={it.icon}
                  a={a}
                  b={b}
                  className={cn(
                    "absolute -z-10 max-sm:right-[-14px] max-sm:bottom-1/2 max-sm:w-[156px] max-sm:translate-y-1/2",
                    "sm:right-0 sm:bottom-0 sm:w-[56%]",
                    lead && "lg:inset-x-0 lg:top-2 lg:bottom-auto lg:h-[calc(100%-172px)] lg:w-full",
                    wide && "lg:right-1 lg:h-full lg:w-auto",
                    i > 1 && "lg:-right-1 lg:-bottom-2 lg:h-[47%] lg:w-auto lg:max-xl:h-[31%]",
                  )}
                />
                <h3
                  className={cn(
                    "font-display text-xl leading-tight font-bold tracking-[-0.02em] max-sm:pr-[124px] md:text-2xl",
                    lead && "lg:text-title lg:font-extrabold",
                    wide && "lg:max-w-[52%] lg:text-title lg:font-extrabold",
                  )}
                >
                  {it.title}
                </h3>
                <p
                  className={cn(
                    "mt-2 text-[15px] leading-relaxed max-sm:pr-[124px] md:text-base",
                    quiet,
                    lead && "lg:max-w-[40ch] lg:text-lg",
                    wide && "lg:max-w-[52%] lg:text-lg",
                  )}
                >
                  {it.body}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
