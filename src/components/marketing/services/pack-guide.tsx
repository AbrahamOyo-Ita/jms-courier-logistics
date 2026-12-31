import * as React from "react";
import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { BadlyPacked, WellPacked } from "./scenes";

/** Packing advice as one picture: the parcel that arrives, beside the one that does not. */
export function PackGuide({
  id,
  label,
  title,
  good,
  bad,
  note,
}: {
  id: string;
  label: string;
  title: string;
  good: string[];
  bad: string[];
  note: string;
}) {
  return (
    <Section id={id} labelledBy={`${id}-heading`} tone="white" className="md:py-16">
      <div className="flex flex-col gap-7 md:gap-9">
        <SectionHeading headingId={`${id}-heading`} label={label} title={title} description={note} layout="stack" />
        <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[28px] md:grid-cols-2 lg:rounded-[32px]">
          <Side word="Do" items={good} kind="do" />
          <Side word="Don't" items={bad} kind="dont" />
        </div>
      </div>
    </Section>
  );
}

function Side({ word, items, kind }: { word: string; items: string[]; kind: "do" | "dont" }) {
  const good = kind === "do";
  const Picture = good ? WellPacked : BadlyPacked;
  const Mark = good ? Check : X;
  return (
    <div
      className={cn(
        "relative flex flex-col gap-2 p-6 md:p-8 xl:px-10",
        good ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-900",
      )}
    >
      <div className="flex items-end justify-between gap-4">
        <h3 className="pb-2 font-display text-[clamp(3rem,6vw,5.5rem)] leading-none font-extrabold tracking-[-0.045em]">
          {word}
        </h3>
        <Picture className="-my-3 w-[clamp(150px,16vw,228px)] shrink-0" />
      </div>
      <ul className={cn("flex flex-col divide-y", good ? "divide-white/20" : "divide-slate-900/12")}>
        {items.map((it) => (
          <li key={it} className="flex gap-3.5 py-3 leading-snug">
            <span
              aria-hidden
              className={cn(
                "mt-px grid size-6 shrink-0 place-items-center rounded-full",
                good ? "bg-gold-400 text-navy-950" : "bg-danger text-white",
              )}
            >
              <Mark strokeWidth={3} className="size-3.5" />
            </span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
