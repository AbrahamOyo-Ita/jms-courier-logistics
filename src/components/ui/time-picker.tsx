"use client";

import * as React from "react";
import { Clock, Moon, Sun, Sunrise, X } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { dayPart, formatTime, timeSlots, type HhMm } from "@/lib/dates/calendar";

const PART_ICON = { Morning: Sunrise, Afternoon: Sun, Evening: Moon } as const;

/**
 * Custom time field: slots grouped into morning, afternoon and evening, shown as chips.
 * Business hours and step come from the caller (e.g. pickup windows from office hours).
 * Arrow keys move between chips (roving tabindex); Enter/Space chooses.
 */
export function TimePicker({
  value,
  onChange,
  start = "08:00",
  end = "18:00",
  step = 30,
  isDisabled,
  placeholder = "Pick a time",
  name,
  disabled,
  clearable,
  className,
  ...aria
}: {
  value: HhMm | undefined;
  onChange: (time: HhMm | undefined) => void;
  start?: HhMm;
  end?: HhMm;
  step?: number;
  /** e.g. times already past for today. */
  isDisabled?: (time: HhMm) => boolean;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const slots = React.useMemo(() => timeSlots(start, end, step), [start, end, step]);
  const groups = React.useMemo(() => {
    const out = new Map<ReturnType<typeof dayPart>, HhMm[]>();
    for (const t of slots) out.set(dayPart(t), [...(out.get(dayPart(t)) ?? []), t]);
    return [...out.entries()];
  }, [slots]);
  const enabled = slots.filter((t) => !isDisabled?.(t));
  const [active, setActive] = React.useState<HhMm | undefined>(value);
  const listRef = React.useRef<HTMLDivElement>(null);
  const focusable = active && enabled.includes(active) ? active : (enabled[0] ?? undefined);

  const focusTime = (t: HhMm) => {
    setActive(t);
    listRef.current?.querySelector<HTMLButtonElement>(`[data-time="${t}"]`)?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!focusable) return;
    const i = enabled.indexOf(focusable);
    const cols = 3;
    const next: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      ArrowDown: i + cols,
      ArrowUp: i - cols,
      Home: 0,
      End: enabled.length - 1,
    };
    if (e.key in next) {
      e.preventDefault();
      const j = Math.max(0, Math.min(enabled.length - 1, next[e.key]!));
      focusTime(enabled[j]!);
    }
  };

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setActive(value);
      }}
    >
      <div className={cn("relative", className)}>
        <PopoverPrimitive.Trigger
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-12 w-full items-center gap-3 rounded-xl border border-input bg-card px-3.5 text-left text-[15px] transition-[border-color,box-shadow] outline-none hover:border-slate-400 focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-danger data-[state=open]:border-blue-500 data-[state=open]:ring-4 data-[state=open]:ring-blue-500/15 dark:bg-input/30",
            clearable && value && "pr-11",
          )}
          {...aria}
        >
          <Clock aria-hidden className="size-4.5 shrink-0 text-blue-700 dark:text-accent-foreground" />
          <span className={cn("min-w-0 flex-1 truncate", !value && "text-muted-foreground")}>
            {value ? formatTime(value) : placeholder}
          </span>
        </PopoverPrimitive.Trigger>
        {clearable && value && !disabled ? (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label="Clear time"
            className="absolute top-1/2 right-2.5 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-slate-100 hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (focusable) requestAnimationFrame(() => focusTime(focusable));
          }}
          className="z-50 w-[min(340px,calc(100vw-24px))] origin-(--radix-popover-content-transform-origin) rounded-3xl border border-slate-100 bg-popover p-4 text-popover-foreground shadow-lift outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 dark:border-border"
        >
          <div
            ref={listRef}
            role="listbox"
            aria-label="Available times"
            onKeyDown={onKeyDown}
            className="-mr-2 flex max-h-[min(360px,60svh)] flex-col gap-4 overflow-y-auto pr-2"
          >
            {groups.map(([part, times]) => {
              const Icon = PART_ICON[part];
              return (
                <div key={part} role="group" aria-label={part} className="flex flex-col gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                    <Icon aria-hidden className="size-3.5" />
                    {part}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {times.map((t) => {
                      const selected = t === value;
                      const off = Boolean(isDisabled?.(t));
                      return (
                        <button
                          key={t}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          data-time={t}
                          disabled={off}
                          tabIndex={t === focusable ? 0 : -1}
                          onClick={() => {
                            onChange(t);
                            setOpen(false);
                          }}
                          className={cn(
                            "h-10 rounded-xl border text-sm font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1",
                            selected
                              ? "border-blue-700 bg-blue-700 font-semibold text-white shadow-[0_6px_16px_-6px_rgba(27,63,160,0.7)]"
                              : "border-slate-100 bg-slate-50 text-foreground hover:border-blue-500 hover:bg-white dark:border-border dark:bg-white/5",
                            off &&
                              "cursor-not-allowed line-through opacity-35 hover:border-slate-100 hover:bg-slate-50",
                          )}
                        >
                          {formatTime(t)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-muted-foreground dark:border-border">
            Slots every {step} minutes, {formatTime(start)} to {formatTime(end)}.
          </p>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
