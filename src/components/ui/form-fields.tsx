"use client";

import * as React from "react";

import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/utils";

/**
 * Drop-in replacements for native form controls, drawn with the JMS select, calendar and
 * time picker. They keep the native contract, so any form works unchanged: `name` posts
 * in FormData, `required` blocks submit with the browser's message, `defaultValue` works
 * uncontrolled, form reset restores it, and `onChange` receives `{ target: { name, value } }`.
 */
type FieldEvent = { target: { name: string; value: string } };

/** Carries the value in the form and takes part in native validation; never seen or focused by users. */
function FormValue({
  name,
  value,
  required,
  disabled,
  onReset,
  focusTarget,
}: {
  name?: string;
  value: string;
  required?: boolean;
  disabled?: boolean;
  onReset: () => void;
  focusTarget: React.RefObject<HTMLElement | null>;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const reset = React.useRef(onReset);
  React.useEffect(() => {
    reset.current = onReset;
  });
  React.useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const handler = () => reset.current();
    form.addEventListener("reset", handler);
    return () => form.removeEventListener("reset", handler);
  }, []);
  return (
    <input
      ref={ref}
      type="text"
      tabIndex={-1}
      aria-hidden="true"
      autoComplete="off"
      name={name}
      value={value}
      required={required}
      disabled={disabled}
      onChange={() => undefined}
      // The browser focuses the first invalid control: pass it on to the visible one.
      onFocus={() => focusTarget.current?.focus()}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full border-0 p-0 opacity-0"
    />
  );
}

function useFieldValue(value: string | undefined, initial: string) {
  const [inner, setInner] = React.useState(initial);
  const controlled = value !== undefined;
  return { current: controlled ? value : inner, setInner, reset: () => setInner(initial) };
}

type Option = { value: string; label: string; disabled: boolean };

// React.Children also unwraps the lazy chunks a server page can send its children in.
function textOf(node: React.ReactNode): string {
  let out = "";
  React.Children.forEach(node, (child) => {
    if (React.isValidElement<{ children?: React.ReactNode }>(child)) out += textOf(child.props.children);
    else if (typeof child === "string" || typeof child === "number") out += child;
  });
  return out;
}

/** Reads <option> children, through fragments, arrays and optgroups. */
export function readOptions(children: React.ReactNode): Option[] {
  const out: Option[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<{ value?: string | number; disabled?: boolean; children?: React.ReactNode }>(child)) return;
    if (child.type === "option") {
      const label = textOf(child.props.children);
      out.push({ value: String(child.props.value ?? label), label, disabled: Boolean(child.props.disabled) });
    } else out.push(...readOptions(child.props.children));
  });
  return out;
}

/** Radix does not allow an empty item value; "" is a real choice in filters ("All"). */
const EMPTY = "__empty__";

export function SelectField({
  children,
  value,
  defaultValue,
  onChange,
  onBlur,
  name,
  required,
  disabled,
  className,
  id,
  ...aria
}: {
  /** <option> elements, exactly as in a native select. */
  children: React.ReactNode;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: FieldEvent) => void;
  onBlur?: () => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}) {
  const options = readOptions(children);
  const empty = options.find((o) => o.value === "");
  // Like a native select: with nothing chosen, the first option is.
  const first = options.find((o) => !o.disabled)?.value ?? "";
  const field = useFieldValue(value === undefined ? undefined : String(value), String(defaultValue ?? first));
  const trigger = React.useRef<HTMLButtonElement>(null);
  // "Choose a city" is a prompt; "All statuses" is a choice.
  const pickEmpty = Boolean(empty && !empty.disabled && !required && !/^(choose|select|pick)\b/i.test(empty.label));
  const known = options.some((o) => o.value === field.current);
  // Uncontrolled and the chosen option has gone (the list depends on another field): never
  // post the stale value.
  const current = value === undefined && !known ? first : field.current;
  const shown = current === "" ? (pickEmpty ? EMPTY : "") : options.some((o) => o.value === current) ? current : "";
  return (
    <span className="relative block min-w-0">
      <Select
        value={shown}
        disabled={disabled}
        onValueChange={(v) => {
          // Radix reports "" while its options are changing; that is not a choice.
          if (v === "") return;
          const next = v === EMPTY ? "" : v;
          field.setInner(next);
          onChange?.({ target: { name: name ?? "", value: next } });
        }}
        onOpenChange={(open) => {
          if (!open) onBlur?.();
        }}
      >
        <SelectTrigger ref={trigger} id={id} aria-required={required || undefined} className={className} {...aria}>
          <SelectValue placeholder={empty?.label || "Choose…"} />
        </SelectTrigger>
        <SelectContent>
          {options
            .filter((o) => o.value !== "" || pickEmpty)
            .map((o) => (
              <SelectItem key={o.value || EMPTY} value={o.value || EMPTY} disabled={o.disabled}>
                {o.label}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <FormValue
        name={name}
        value={current}
        required={required}
        disabled={disabled}
        onReset={field.reset}
        focusTarget={trigger}
      />
    </span>
  );
}

type DateFieldProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (event: FieldEvent) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

/** Date input (YYYY-MM-DD) using the JMS calendar. */
export function DateField({ value, defaultValue, onChange, name, required, disabled, className, ...rest }: DateFieldProps) {
  const field = useFieldValue(value, defaultValue ?? "");
  const box = React.useRef<HTMLSpanElement>(null);
  const button = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    button.current = box.current?.querySelector("button") ?? null;
  });
  return (
    <span ref={box} className={cn("relative block min-w-0", className)}>
      <DatePicker
        value={field.current || undefined}
        disabled={disabled}
        clearable={!required}
        onChange={(iso) => {
          field.setInner(iso ?? "");
          onChange?.({ target: { name: name ?? "", value: iso ?? "" } });
        }}
        {...rest}
      />
      <FormValue
        name={name}
        value={field.current}
        required={required}
        disabled={disabled}
        onReset={field.reset}
        focusTarget={button}
      />
    </span>
  );
}

/** Date and time input (YYYY-MM-DDTHH:mm, local time) using the JMS calendar and time picker. */
export function DateTimeField({
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  className,
  min,
  max,
  id,
}: DateFieldProps) {
  const initial = value ?? defaultValue ?? "";
  const [date, setDate] = React.useState(initial.slice(0, 10));
  const [time, setTime] = React.useState(initial.slice(11, 16));
  const box = React.useRef<HTMLSpanElement>(null);
  const button = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    // Send people to the half that is still missing.
    const buttons = box.current?.querySelectorAll<HTMLElement>("button[aria-haspopup]");
    button.current = (date ? buttons?.[1] : buttons?.[0]) ?? null;
  });
  // Controlled: follow a value set from outside, but keep a half-filled date or time.
  const [seen, setSeen] = React.useState(value);
  if (value !== undefined && value !== seen) {
    setSeen(value);
    if (value) {
      setDate(value.slice(0, 10));
      setTime(value.slice(11, 16));
    } else if (date && time) {
      setDate("");
      setTime("");
    }
  }
  const joined = (d: string, t: string) => (d && t ? `${d}T${t}` : "");
  const emit = (d: string, t: string) => onChange?.({ target: { name: name ?? "", value: joined(d, t) } });
  return (
    <span ref={box} className={cn("relative grid min-w-0 gap-2 sm:grid-cols-2", className)}>
      <DatePicker
        id={id}
        value={date || undefined}
        min={min}
        max={max}
        disabled={disabled}
        clearable={!required}
        onChange={(iso) => {
          setDate(iso ?? "");
          if (!iso) setTime("");
          emit(iso ?? "", iso ? time : "");
        }}
      />
      <TimePicker
        value={time || undefined}
        start="00:00"
        end="23:45"
        step={15}
        disabled={disabled}
        clearable={!required}
        onChange={(t) => {
          setTime(t ?? "");
          emit(date, t ?? "");
        }}
      />
      <FormValue
        name={name}
        value={joined(date, time)}
        // A date without a time (or the reverse) would otherwise be dropped silently.
        required={required || Boolean(date) !== Boolean(time)}
        disabled={disabled}
        onReset={() => {
          setDate(initial.slice(0, 10));
          setTime(initial.slice(11, 16));
        }}
        focusTarget={button}
      />
    </span>
  );
}
