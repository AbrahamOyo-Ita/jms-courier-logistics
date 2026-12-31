"use client";

import { MARK_ICONS } from "@/components/shipping/shipping-ticket";
import { HANDLING_MARK_IDS, HANDLING_MARKS, type HandlingMark } from "@/lib/labels/ticket";
import { cn } from "@/lib/utils";

/** A choice shown as a button, pressed when it is the one in use. */
export const TILE =
  "flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium outline-none transition-colors hover:border-blue-700 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white";

export function Marks({ value, onChange }: { value: HandlingMark[]; onChange: (next: HandlingMark[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 font-display text-lg font-bold">Handling</legend>
      <div className="flex flex-wrap gap-2">
        {HANDLING_MARK_IDS.map((mark) => {
          const Icon = MARK_ICONS[mark];
          const on = value.includes(mark);
          return (
            <button
              key={mark}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((m) => m !== mark) : [...value, mark])}
              className={cn(TILE, "justify-start")}
            >
              <Icon aria-hidden className="size-4" /> {HANDLING_MARKS[mark]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
