import * as React from "react";

import type { ServiceIconName, ServiceStep } from "@/content/services/types";
import { Section, type SectionTone } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { SERVICE_ICONS } from "./icons";

/**
 * How a service works: four cards stepping down the page, joined by dashed arrows. The upright
 * label on each says where that step happens. The service's own vehicle travels the arrows as the
 * reader scrolls (.step-path in marketing.css). It has room for 14 letters.
 */
export function StepPath({
  id,
  label,
  title,
  steps,
  vehicle,
  tone = "white",
}: {
  id: string;
  label: string;
  title: string;
  steps: ServiceStep[];
  vehicle: ServiceIconName;
  tone?: SectionTone;
}) {
  const Vehicle = SERVICE_ICONS[vehicle];
  return (
    <Section id={id} labelledBy={`${id}-heading`} tone={tone} className="overflow-x-clip md:py-16">
      <div className="flex flex-col gap-8 md:gap-9">
        <SectionHeading headingId={`${id}-heading`} label={label} title={title} layout="stack" />
        <ol className="step-path">
          {steps.map((s, i) => {
            const Icon = SERVICE_ICONS[s.icon];
            return (
              <li key={s.title}>
                <div className="step-card">
                  <span className="step-where">
                    <span>{s.where}</span>
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-1">
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="step-icon">
                        <Icon strokeWidth={1.9} className="size-5" />
                      </span>
                      <h3 className="font-display text-xl leading-tight font-bold tracking-[-0.02em] text-slate-900 xl:text-2xl">
                        <span className="sr-only">Step </span>
                        {i + 1} {s.title}
                      </h3>
                    </div>
                    <p className="text-[15px] leading-relaxed text-slate-600 lg:max-xl:text-sm lg:max-xl:leading-normal xl:text-base xl:leading-[1.55]">
                      {s.body}
                    </p>
                  </div>
                </div>
                {i < steps.length - 1 ? (
                  <span aria-hidden className="step-link">
                    <svg className="step-line">
                      <rect rx="22" />
                    </svg>
                    <svg viewBox="0 0 12 8" className="step-tip">
                      <path d="M1 1l5 5.5L11 1" />
                    </svg>
                    <span className="step-rider" data-turns={vehicle === "plane" || undefined}>
                      <Vehicle strokeWidth={2} className="size-[18px]" />
                    </span>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}
