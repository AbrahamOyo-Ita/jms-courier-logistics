"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import {
  addDays,
  addMonths,
  clampIso,
  formatIso,
  monthGrid,
  parts,
  todayIso,
  weekdayMon0,
  type IsoDate,
} from "@/lib/dates/calendar";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type CalendarProps = {
  value: IsoDate | undefined;
  onSelect: (iso: IsoDate) => void;
  min?: IsoDate;
  max?: IsoDate;
  /** Extra rule, e.g. no Sunday pickups. */
  isDisabled?: (iso: IsoDate) => boolean;
  /** Focus the active day when mounted (inside the popover). */
  autoFocus?: boolean;
  className?: string;
};

/**
 * Custom month calendar, keyboard-first (WAI-ARIA date grid pattern): arrows move a
 * day/week, PageUp/PageDown a month, Home/End the week, Enter/Space selects.
 */
export function Calendar({ value, onSelect, min, max, isDisabled, autoFocus, className }: CalendarProps) {
  const today = React.useMemo(() => todayIso(), []);
  const [active, setActive] = React.useState<IsoDate>(() => clampIso(value ?? today, min, max));
  const { y, m0 } = parts(active);
  const weeks = monthGrid(y, m0);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const focusNext = React.useRef(Boolean(autoFocus));
  const monthLabel = new Intl.DateTimeFormat("en-NG", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m0, 1)),
  );

  const disabled = (iso: IsoDate) => (min && iso < min) || (max && iso > max) || Boolean(isDisabled?.(iso));

  React.useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${active}"]`)?.focus();
  }, [active]);

  const move = (next: IsoDate) => {
    focusNext.current = true;
    setActive(clampIso(next, min, max));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, () => IsoDate> = {
      ArrowLeft: () => addDays(active, -1),
      ArrowRight: () => addDays(active, 1),
      ArrowUp: () => addDays(active, -7),
      ArrowDown: () => addDays(active, 7),
      PageUp: () => addMonths(active, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(active, e.shiftKey ? 12 : 1),
      Home: () => addDays(active, -weekdayMon0(active)),
      End: () => addDays(active, 6 - weekdayMon0(active)),
    };
    const fn = map[e.key];
    if (fn) {
      e.preventDefault();
      move(fn());
    }
  };

  const prevDisabled = Boolean(min && addMonths(active, -1).slice(0, 7) < min.slice(0, 7));
  const nextDisabled = Boolean(max && addMonths(active, 1).slice(0, 7) > max.slice(0, 7));
  const navBtn =
    "grid size-9 place-items-center rounded-full text-foreground transition-colors outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-white/10";

  return (
    <div className={cn("w-[296px] select-none", className)}>
      <div className="mb-3 flex items-center justify-between">
        {/* A birthday or licence expiry is years away: month arrows alone take too long. */}
        <button
          type="button"
          className={navBtn}
          onClick={() => setActive(clampIso(addMonths(active, -12), min, max))}
          disabled={prevDisabled}
          aria-label="Previous year"
        >
          <ChevronsLeft className="size-4.5" />
        </button>
        <button
          type="button"
          className={navBtn}
          onClick={() => setActive(addMonths(active, -1))}
          disabled={prevDisabled}
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4.5" />
        </button>
        <p aria-live="polite" className="min-w-0 flex-1 text-center font-display text-[15px] font-bold">
          {monthLabel}
        </p>
        <button
          type="button"
          className={navBtn}
          onClick={() => setActive(addMonths(active, 1))}
          disabled={nextDisabled}
          aria-label="Next month"
        >
          <ChevronRight className="size-4.5" />
        </button>
        <button
          type="button"
          className={navBtn}
          onClick={() => setActive(clampIso(addMonths(active, 12), min, max))}
          disabled={nextDisabled}
          aria-label="Next year"
        >
          <ChevronsRight className="size-4.5" />
        </button>
      </div>
      <div ref={gridRef} role="grid" aria-label={monthLabel} onKeyDown={onKeyDown}>
        <div role="row" className="mb-1 grid grid-cols-7">
          {WEEKDAYS.map((d, i) => (
            <span
              key={d}
              role="columnheader"
              aria-label={WEEKDAY_NAMES[i]}
              className="grid h-8 place-items-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
            >
              {d}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div role="row" key={week[0]!.iso} className="grid grid-cols-7">
            {week.map((day) => {
              const selected = day.iso === value;
              const isToday = day.iso === today;
              const off = disabled(day.iso);
              return (
                <span
                  role="gridcell"
                  key={day.iso}
                  aria-selected={selected || undefined}
                  className="grid place-items-center p-0.5"
                >
                  <button
                    type="button"
                    data-iso={day.iso}
                    tabIndex={day.iso === active ? 0 : -1}
                    disabled={off}
                    aria-label={formatIso(day.iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => onSelect(day.iso)}
                    onFocus={() => setActive(day.iso)}
                    className={cn(
                      "relative grid size-10 place-items-center rounded-xl text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1",
                      day.inMonth ? "text-foreground" : "text-muted-foreground/60",
                      !selected && !off && "hover:bg-slate-100 dark:hover:bg-white/10",
                      selected && "bg-blue-700 font-semibold text-white shadow-[0_6px_16px_-6px_rgba(27,63,160,0.7)]",
                      off && "cursor-not-allowed text-muted-foreground/40 line-through decoration-1",
                    )}
                  >
                    {day.day}
                    {isToday ? (
                      <span
                        aria-hidden
                        className={cn(
                          "absolute bottom-1.5 size-1 rounded-full",
                          selected ? "bg-gold-400" : "bg-blue-500",
                        )}
                      />
                    ) : null}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Date field: a trigger that looks like the other inputs and opens the custom calendar.
 * Value is an ISO date string; the form posts it through a hidden input when `name` is set.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  isDisabled,
  placeholder = "Pick a date",
  name,
  disabled,
  clearable,
  presets,
  className,
  ...aria
}: {
  value: IsoDate | undefined;
  onChange: (iso: IsoDate | undefined) => void;
  min?: IsoDate;
  max?: IsoDate;
  isDisabled?: (iso: IsoDate) => boolean;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  clearable?: boolean;
  /** Quick picks such as Today / Tomorrow, as day offsets from today. */
  presets?: { label: string; days: number }[];
  className?: string;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const today = React.useMemo(() => todayIso(), []);
  const ok = (iso: IsoDate) => !((min && iso < min) || (max && iso > max) || isDisabled?.(iso));
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <div className={cn("relative", className)}>
        <PopoverPrimitive.Trigger
          type="button"
          disabled={disabled}
          className={cn(
            "group/date flex h-12 w-full items-center gap-3 rounded-xl border border-input bg-card px-3.5 text-left text-[15px] transition-[border-color,box-shadow] outline-none hover:border-slate-400 focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-danger data-[state=open]:border-blue-500 data-[state=open]:ring-4 data-[state=open]:ring-blue-500/15 dark:bg-input/30",
            clearable && value && "pr-11",
          )}
          {...aria}
        >
          <CalendarDays aria-hidden className="size-4.5 shrink-0 text-blue-700 dark:text-accent-foreground" />
          <span className={cn("min-w-0 flex-1 truncate", !value && "text-muted-foreground")}>
            {value ? formatIso(value) : placeholder}
          </span>
        </PopoverPrimitive.Trigger>
        {clearable && value && !disabled ? (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label="Clear date"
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
          className="z-50 origin-(--radix-popover-content-transform-origin) rounded-3xl border border-slate-100 bg-popover p-4 text-popover-foreground shadow-lift outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 dark:border-border"
        >
          {presets?.length ? (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {presets.map((p) => {
                const iso = addDays(today, p.days);
                return (
                  <button
                    key={p.label}
                    type="button"
                    disabled={!ok(iso)}
                    onClick={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    className={cn(
                      "h-8 rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-40",
                      value === iso
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-100 bg-slate-50 text-foreground hover:border-blue-500 dark:border-border dark:bg-white/5",
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          ) : null}
          <Calendar
            value={value}
            min={min}
            max={max}
            isDisabled={isDisabled}
            autoFocus
            onSelect={(iso) => {
              onChange(iso);
              setOpen(false);
            }}
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
