"use client";

import * as React from "react";
import { ArrowLeft } from "lucide-react";

import type { SaveState } from "@/lib/applications/draft";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { SaveIndicator } from "./save-indicator";

export type WizardStep<S extends string> = { id: S; label: string; title: string; description: string };

/**
 * Shared frame for the multi-step applications: progress (vertical Stepper on large
 * screens, compact bar below), the step heading that receives focus on every step
 * change, and the save indicator.
 */
export function WizardFrame<S extends string>({
  steps,
  current,
  completed,
  canVisit,
  onGoto,
  save,
  live,
  banner,
  children,
}: {
  steps: WizardStep<S>[];
  current: S;
  completed: S[];
  canVisit: (step: S) => boolean;
  onGoto: (step: S) => void;
  save: SaveState;
  live: boolean;
  /** Notes above the step (reviewer note, device-only notice). */
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const index = Math.max(
    0,
    steps.findIndex((s) => s.id === current),
  );
  const step = steps[index]!;
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const first = React.useRef(true);

  // Move focus to the new step's heading (not on first load), so keyboard and screen
  // reader users land at the start of the step.
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h = headingRef.current;
    if (!h) return;
    h.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = h.getBoundingClientRect().top + window.scrollY - 96;
    if (window.scrollY > top) window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  }, [current]);

  // The Stepper marks steps before `current` as done; jumping is allowed to completed
  // steps and the first open one.
  const stepperSteps = steps.map((s) => ({ id: s.id, label: s.label }));
  const pct = ((index + 1) / steps.length) * 100;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
      <aside className="hidden lg:block">
        <div className="sticky top-28 rounded-[24px] border bg-card p-4 shadow-soft">
          <Stepper
            steps={stepperSteps}
            current={index}
            orientation="vertical"
            onStepClick={(i) => {
              const target = steps[i]?.id;
              if (target && canVisit(target)) onGoto(target);
            }}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-2 lg:hidden">
          <div className="flex items-center justify-between gap-3 text-sm">
            <p>
              <span className="font-semibold">
                Step {index + 1} of {steps.length}
              </span>
              <span className="text-muted-foreground"> · {step.label}</span>
            </p>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-muted"
            role="progressbar"
            aria-label="Application progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={index + 1}
          >
            <div
              className="h-full rounded-full bg-blue-700 transition-[width] duration-500 ease-out-soft motion-reduce:transition-none"
              style={{ width: `${pct}%` }}
            />
          </div>
          {completed.length ? (
            <div className="-mx-1 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-1 pb-1">
              {steps.map((s, i) => {
                const open = canVisit(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!open}
                    onClick={() => onGoto(s.id)}
                    aria-current={s.id === current ? "step" : undefined}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                      s.id === current
                        ? "border-blue-700 bg-blue-700 text-white"
                        : completed.includes(s.id)
                          ? "border-blue-700/30 bg-accent text-blue-700 dark:text-accent-foreground"
                          : "bg-card text-muted-foreground disabled:opacity-60",
                    )}
                  >
                    {i + 1}. {s.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {banner}

        <section aria-labelledby="wizard-step-heading" className="rounded-[24px] border bg-card p-5 shadow-soft sm:p-8">
          <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold tracking-[0.14em] text-blue-700 uppercase dark:text-accent-foreground">
                Step {index + 1} of {steps.length}
              </p>
              <h2
                id="wizard-step-heading"
                ref={headingRef}
                tabIndex={-1}
                className="text-2xl font-bold tracking-tight outline-none sm:text-[1.75rem]"
              >
                {step.title}
              </h2>
              <p className="text-sm text-muted-foreground">{step.description}</p>
            </div>
            <SaveIndicator state={save} live={live} className="self-start" />
          </header>
          {children}
        </section>
      </div>
    </div>
  );
}

/** Back / Continue row at the bottom of each step. */
export function StepNav({
  onBack,
  busy,
  continueLabel = "Save and continue",
  disabled,
  extra,
}: {
  onBack?: () => void;
  busy?: boolean;
  continueLabel?: string;
  disabled?: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <div className="mt-8 flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
      {onBack ? (
        <Button type="button" variant="ghost" onClick={onBack} className="sm:-ml-3">
          <ArrowLeft aria-hidden /> Back
        </Button>
      ) : (
        <span />
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {extra}
        <Button type="submit" loading={busy} disabled={disabled} arrow size="lg">
          {continueLabel}
        </Button>
      </div>
    </div>
  );
}

/** Form-level error (server or network), announced to screen readers. */
export function FormAlert({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-4 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-[#a51b1b] dark:text-[#f8a3a3]"
    >
      {message}
    </p>
  );
}
