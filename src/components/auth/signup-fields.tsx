"use client";

import * as React from "react";
import Link from "next/link";

import { SIGNUP_COUNTRIES } from "@/lib/auth/schemas";
import { PHONE_COUNTRIES } from "@/lib/phone";
import { Checkbox } from "@/components/ui/checkbox";
import type { SelectOption } from "@/components/ui/select";

export const COUNTRY_OPTIONS: SelectOption[] = SIGNUP_COUNTRIES.map((code) => {
  const c = PHONE_COUNTRIES.find((p) => p.code === code);
  return { value: code, label: c ? `${c.flag}  ${c.name}` : code };
});

/** Terms and privacy consent, with links that open in a new tab so the form isn't lost. */
export function TermsCheckbox({
  checked,
  onCheckedChange,
  error,
  onBlur,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  error?: string;
  onBlur?: () => void;
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-3">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(v === true)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5"
        />
        <label htmlFor={id} className="text-sm leading-relaxed text-slate-600">
          I agree to the JMS{" "}
          <Link
            href="/legal/terms"
            target="_blank"
            className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/legal/privacy"
            target="_blank"
            className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
          >
            Privacy Policy
          </Link>
          .<span className="sr-only"> (links open in a new tab; required)</span>
        </label>
      </div>
      <p id={`${id}-error`} aria-live="polite" className={error ? "pl-8 text-xs font-medium text-danger" : "sr-only"}>
        {error ?? ""}
      </p>
    </div>
  );
}

/** Hidden from people (and assistive tech); bots that fill every field reveal themselves. */
export function Honeypot(props: React.ComponentProps<"input">) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input type="text" tabIndex={-1} autoComplete="off" {...props} />
      </label>
    </div>
  );
}
