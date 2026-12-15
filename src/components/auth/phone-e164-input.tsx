"use client";

import * as React from "react";
import type { CountryCode } from "libphonenumber-js/min";

import { parsePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { PhoneInput, emptyPhone, type PhoneValue } from "@/components/ui/phone-input";

function fromE164(e164: string | null | undefined, fallback: CountryCode): PhoneValue {
  if (!e164) return emptyPhone(fallback);
  const p = parsePhone(e164, fallback);
  return p.valid ? { country: p.country ?? fallback, raw: p.national, e164: p.e164 } : emptyPhone(fallback);
}

/**
 * PhoneInput adapted for forms whose value is an E.164 string (what the shared Zod
 * schemas expect). Holds the typed text locally; reports E.164 when valid, "" otherwise,
 * so the schema shows "Enter a valid phone number".
 */
export function PhoneE164Input({
  value,
  onChange,
  defaultCountry = "NG",
  className,
  ...props
}: Omit<React.ComponentProps<typeof PhoneInput>, "value" | "onChange"> & {
  value: string | undefined;
  onChange: (e164: string) => void;
  defaultCountry?: CountryCode;
}) {
  const [phone, setPhone] = React.useState<PhoneValue>(() => fromE164(value, defaultCountry));
  // Follow external resets (form.reset / setValue with a different number).
  const last = React.useRef(value);
  React.useEffect(() => {
    if (value !== last.current && value !== (phone.e164 ?? "")) setPhone(fromE164(value, defaultCountry));
    last.current = value;
  }, [value, phone.e164, defaultCountry]);

  return (
    <PhoneInput
      {...props}
      className={cn("h-12", className)}
      value={phone}
      onChange={(v) => {
        setPhone(v);
        last.current = v.e164 ?? "";
        onChange(v.e164 ?? "");
      }}
    />
  );
}
