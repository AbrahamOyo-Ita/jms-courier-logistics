"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Number field with the JMS stepper in place of the browser's own arrows. It is still a real
 * `<input type="number">`, so `name`, `min`, `max`, `step`, `required`, react-hook-form's
 * `register` and the arrow keys work as they always did. Use this, never a bare
 * `type="number"`: the browser's arrows are switched off in globals.css.
 *
 * `by` is what one press adds. It defaults to `step`, or to 1 where the step is only there to
 * allow decimals (0.01, "any").
 */
export function NumberInput({
  className,
  wrapperClassName,
  by,
  ref,
  ...props
}: React.ComponentProps<"input"> & { by?: number; wrapperClassName?: string }) {
  const input = React.useRef<HTMLInputElement | null>(null);
  const hold = React.useRef<number | undefined>(undefined);
  const step = Number(props.step ?? 1);
  const amount = by ?? (step >= 1 ? step : 1);

  const setRef = React.useCallback(
    (el: HTMLInputElement | null) => {
      input.current = el;
      if (typeof ref === "function") return ref(el);
      if (ref) ref.current = el;
    },
    [ref],
  );

  const move = React.useCallback(
    (direction: 1 | -1) => {
      const el = input.current;
      if (!el || el.disabled || el.readOnly) return;
      const decimals = Math.max(0, ...[el.value, String(amount)].map((v) => v.split(".")[1]?.length ?? 0));
      const min = el.min === "" ? -Infinity : Number(el.min);
      const max = el.max === "" ? Infinity : Number(el.max);
      const next = Math.min(max, Math.max(min, Number(el.value || 0) + direction * amount));
      // Past React's own setter, so its change event fires for controlled and registered fields alike.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        el,
        String(+next.toFixed(decimals)),
      );
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
    [amount],
  );

  const stop = React.useCallback(() => window.clearTimeout(hold.current), []);
  React.useEffect(() => stop, [stop]);

  /** One press moves once; holding keeps going, faster after a moment. */
  const press = (direction: 1 | -1) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    move(direction);
    let wait = 420;
    const again = () => {
      move(direction);
      wait = Math.max(45, wait * 0.8);
      hold.current = window.setTimeout(again, Math.min(wait, 140));
    };
    hold.current = window.setTimeout(again, wait);
  };

  const key =
    "grid flex-1 cursor-pointer touch-manipulation place-items-center text-blue-700 transition-colors duration-150 select-none hover:bg-blue-700 hover:text-white active:bg-blue-800 dark:text-highlight";
  return (
    <span className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)]", wrapperClassName)}>
      <input
        {...props}
        ref={setRef}
        type="number"
        onWheel={(e) => e.currentTarget.blur()}
        className={cn("[grid-area:1/1]", className, "pr-11 font-sans tabular-nums")}
      />
      {/* For pointers only: the keyboard has the arrow keys and screen readers have the field itself. */}
      {props.disabled || props.readOnly ? null : (
        <span
          aria-hidden
          // Inside a <label>, a click would also focus the field and open the phone keyboard.
          onClick={(e) => e.preventDefault()}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          className="mr-1.5 mb-1.5 flex h-8 w-7 flex-col self-end justify-self-end overflow-hidden rounded-lg bg-accent [grid-area:1/1]"
        >
          <span onPointerDown={press(1)} data-step="up" className={key}>
            <ChevronUp className="size-3.5" strokeWidth={2.75} />
          </span>
          <span onPointerDown={press(-1)} data-step="down" className={key}>
            <ChevronDown className="size-3.5" strokeWidth={2.75} />
          </span>
        </span>
      )}
    </span>
  );
}
