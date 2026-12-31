"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

/**
 * A text field that offers matching suggestions while you type, in the JMS list style. Any text
 * is allowed, so it replaces the browser's `<datalist>`; for a fixed choice use Combobox.
 */
export function SuggestInput({
  suggestions,
  ref,
  ...props
}: React.ComponentProps<typeof Input> & { suggestions: readonly string[] }) {
  const input = React.useRef<HTMLInputElement | null>(null);
  const listId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [at, setAt] = React.useState(-1);
  const q = typed.trim().toLowerCase();
  const matches = React.useMemo(
    () =>
      suggestions
        .filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q)
        .sort((a, b) => Number(b.toLowerCase().startsWith(q)) - Number(a.toLowerCase().startsWith(q)))
        .slice(0, 8),
    [suggestions, q],
  );
  const shown = open && matches.length > 0;

  function choose(value: string) {
    const el = input.current;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    setOpen(false);
  }

  return (
    <span className="relative block min-w-0">
      <Input
        {...props}
        ref={(el) => {
          input.current = el;
          if (typeof ref === "function") return ref(el);
          if (ref) ref.current = el;
        }}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown && at >= 0 ? `${listId}-${at}` : undefined}
        autoComplete="off"
        onFocus={(e) => {
          setTyped(e.target.value);
          setOpen(true);
          props.onFocus?.(e);
        }}
        onChange={(e) => {
          setTyped(e.target.value);
          setAt(-1);
          setOpen(true);
          props.onChange?.(e);
        }}
        onBlur={(e) => {
          setOpen(false);
          props.onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (!shown) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setAt((n) => (n + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
          }
          if (e.key === "Enter" && at >= 0) {
            e.preventDefault();
            choose(matches[at]!);
          }
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        hidden={!shown}
        className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl"
      >
        {matches.map((m, i) => (
          <li
            key={m}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === at}
            // Before the field loses focus, which would close the list first.
            onPointerDown={(e) => {
              e.preventDefault();
              choose(m);
            }}
            onPointerEnter={() => setAt(i)}
            className={cn("cursor-pointer rounded-xl px-3 py-2.5 text-sm font-medium", i === at && "bg-accent")}
          >
            {m}
          </li>
        ))}
      </ul>
    </span>
  );
}
