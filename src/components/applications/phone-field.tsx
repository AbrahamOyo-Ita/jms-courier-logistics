"use client";

import * as React from "react";
import type { CountryCode } from "libphonenumber-js/min";

import { parsePhone } from "@/lib/phone";
import { PhoneInput, emptyPhone, type PhoneValue } from "@/components/ui/phone-input";
import type { FieldRenderProps } from "@/components/ui/field";

function fromE164(v: string | undefined): PhoneValue {
  if (!v) return emptyPhone();
  const p = parsePhone(v, "NG");
  return p.valid ? { country: (p.country ?? "NG") as CountryCode, raw: p.national, e164: p.e164 } : emptyPhone();
}

/**
 * PhoneInput bound to a plain E.164 string (what the schemas store). While the number
 * is incomplete the value is the typed text, so validation reports it as invalid.
 */
export function PhoneField({
  value,
  onChange,
  onBlur,
  field,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  onBlur?: () => void;
  field: FieldRenderProps;
}) {
  const [phone, setPhone] = React.useState<PhoneValue>(() => fromE164(value));
  return (
    <PhoneInput
      id={field.id}
      aria-describedby={field["aria-describedby"]}
      invalid={field.invalid}
      value={phone}
      onBlur={onBlur}
      onChange={(p) => {
        setPhone(p);
        onChange(p.e164 ?? p.raw);
      }}
    />
  );
}
