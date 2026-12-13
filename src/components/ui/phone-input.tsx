"use client";

import * as React from "react";
import type { CountryCode } from "libphonenumber-js/min";

import { cn } from "@/lib/utils";
import { PHONE_COUNTRIES, dialCode, formatAsYouType, parsePhone } from "@/lib/phone";

export type PhoneValue = {
  country: CountryCode;
  /** What the user typed (formatted as they type). */
  raw: string;
  /** E.164 when valid, else null. Submit this to the server. */
  e164: string | null;
};

type PhoneInputProps = {
  value: PhoneValue;
  onChange: (value: PhoneValue) => void;
  /** Restrict countries; defaults to all in PHONE_COUNTRIES (NG +234 and GH +233 first). */
  countries?: CountryCode[];
  id?: string;
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-describedby"?: string;
  onBlur?: () => void;
};

export function emptyPhone(country: CountryCode = "NG"): PhoneValue {
  return { country, raw: "", e164: null };
}

function PhoneInput({
  value,
  onChange,
  countries,
  id,
  name,
  disabled,
  invalid,
  className,
  onBlur,
  ...aria
}: PhoneInputProps) {
  const list = countries ? PHONE_COUNTRIES.filter((c) => countries.includes(c.code)) : PHONE_COUNTRIES;

  const update = (country: CountryCode, raw: string) => {
    const parsed = parsePhone(raw, country);
    onChange({ country, raw, e164: parsed.valid ? parsed.e164 : null });
  };

  return (
    <div
      className={cn(
        "flex h-11 w-full items-stretch overflow-hidden rounded-xl border border-input bg-card",
        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
        invalid && "border-destructive ring-destructive/20",
        disabled && "opacity-50",
        className,
      )}
    >
      <label className="sr-only" htmlFor={id ? `${id}-country` : undefined}>
        Country code
      </label>
      <select
        id={id ? `${id}-country` : undefined}
        value={value.country}
        disabled={disabled}
        onChange={(e) => update(e.target.value as CountryCode, value.raw)}
        className="border-r border-input bg-muted/60 pr-1 pl-3 text-base font-medium outline-none md:text-sm"
      >
        {list.map((c) => (
          <option key={c.code} value={c.code}>
            {c.flag} {dialCode(c.code)}
          </option>
        ))}
      </select>
      <input
        id={id}
        name={name}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        disabled={disabled}
        aria-invalid={invalid || undefined}
        value={value.raw}
        onBlur={onBlur}
        onChange={(e) => update(value.country, formatAsYouType(e.target.value, value.country))}
        placeholder={
          value.country === "NG" ? "0803 123 4567" : value.country === "GH" ? "024 123 4567" : "Phone number"
        }
        className="min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground md:text-sm"
        {...aria}
      />
    </div>
  );
}

export { PhoneInput };
