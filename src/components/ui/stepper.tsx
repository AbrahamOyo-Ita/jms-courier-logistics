"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export type Step = { id: string; label: string; description?: string };

type StepperProps = {
  steps: Step[];
  /** Zero-based index of the current step. */
  current: number;
  /** If provided, completed steps become buttons that jump back. */
  onStepClick?: (index: number) => void;
  orientation?: "horizontal" | "vertical";
  className?: string;
};

/**
 * Wizard progress indicator. On small screens the horizontal stepper collapses to
 * "Step 3 of 8 · Label" plus a progress bar, so it never overflows at 360px.
 */
function Stepper({ steps, current, onStepClick, orientation = "horizontal", className }: StepperProps) {
  const pct = steps.length > 1 ? (current / (steps.length - 1)) * 100 : 100;
  const currentStep = steps[current];

  return (
    <nav aria-label="Progress" className={cn("w-full", className)} data-slot="stepper">
      {orientation === "horizontal" ? (
        <div className="flex flex-col gap-2 md:hidden">
          <p className="text-sm">
            <span className="font-semibold">
              Step {current + 1} of {steps.length}
            </span>
            {currentStep ? <span className="text-muted-foreground"> · {currentStep.label}</span> : null}
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={current + 1}
            aria-label="Wizard progress"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out-soft"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      ) : null}

      <ol className={cn(orientation === "horizontal" ? "hidden items-start md:flex" : "flex flex-col gap-1")}>
        {steps.map((step, i) => {
          const state = i < current ? "complete" : i === current ? "current" : "upcoming";
          const clickable = !!onStepClick && state === "complete";
          const Marker = (
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold transition-colors",
                state === "complete" && "border-primary bg-primary text-primary-foreground",
                state === "current" && "border-primary bg-card text-primary ring-4 ring-primary/15",
                state === "upcoming" && "border-input bg-card text-muted-foreground",
              )}
            >
              {state === "complete" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
            </span>
          );
          const Label = (
            <span className="flex flex-col text-left">
              <span className={cn("text-sm font-medium", state === "upcoming" && "text-muted-foreground")}>
                {step.label}
              </span>
              {step.description ? <span className="text-xs text-muted-foreground">{step.description}</span> : null}
            </span>
          );
          const content = (
            <>
              {Marker}
              {Label}
              <span className="sr-only">
                {state === "complete" ? "(completed)" : state === "current" ? "(current step)" : ""}
              </span>
            </>
          );
          return (
            <li
              key={step.id}
              aria-current={state === "current" ? "step" : undefined}
              className={cn(orientation === "horizontal" ? "flex flex-1 items-center gap-3 last:flex-none" : "")}
            >
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStepClick?.(i)}
                  className="flex items-center gap-3 rounded-xl p-1 hover:bg-accent"
                >
                  {content}
                </button>
              ) : (
                <div className="flex items-center gap-3 p-1">{content}</div>
              )}
              {orientation === "horizontal" && i < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn("mx-2 h-0.5 min-w-6 flex-1 rounded-full", i < current ? "bg-primary" : "bg-border")}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export { Stepper };
