"use client";

import * as React from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return <RadioGroupPrimitive.Root data-slot="radio-group" className={cn("grid gap-3", className)} {...props} />;
}

/** Custom radio: ring that fills with a brand-blue dot. */
function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "relative aspect-square size-5 shrink-0 rounded-full border-[1.5px] border-slate-400 bg-card transition-[border-color,box-shadow] outline-none before:absolute before:-inset-3 before:content-[''] hover:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger data-[state=checked]:border-blue-700 dark:bg-input/30",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        data-slot="radio-group-indicator"
        className="absolute inset-0 grid place-items-center data-[state=checked]:animate-in data-[state=checked]:duration-150 data-[state=checked]:zoom-in-50"
      >
        <span className="size-2.5 rounded-full bg-blue-700" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  );
}

/**
 * Card-style radio for choices that need a description (service tier, pickup vs
 * drop-off). The whole card is the hit area; the checked card gets a blue border.
 */
function RadioCard({
  className,
  title,
  description,
  aside,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-card"
      className={cn(
        "group/radio-card flex w-full items-start gap-3 rounded-2xl border-[1.5px] border-input bg-card p-4 text-left transition-[border-color,box-shadow,background-color] outline-none hover:border-slate-400 focus-visible:ring-4 focus-visible:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-blue-700 data-[state=checked]:bg-blue-700/[0.03] data-[state=checked]:shadow-[0_0_0_3px_rgba(27,63,160,0.12)] dark:bg-input/30",
        className,
      )}
      {...props}
    >
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-slate-400 group-data-[state=checked]/radio-card:border-blue-700">
        <span className="size-2.5 scale-0 rounded-full bg-blue-700 transition-transform duration-150 group-data-[state=checked]/radio-card:scale-100" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold text-foreground">{title}</span>
        {description ? <span className="text-sm text-muted-foreground">{description}</span> : null}
      </span>
      {aside ? <span className="shrink-0 text-right">{aside}</span> : null}
    </RadioGroupPrimitive.Item>
  );
}

export { RadioCard, RadioGroup, RadioGroupItem };
