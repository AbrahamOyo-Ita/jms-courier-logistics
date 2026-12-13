import { AsYouType, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";

/**
 * Countries offered in phone pickers. Nigeria and Ghana are launch markets and listed first;
 * the rest are the "coming soon" corridors (UK, UAE, South Africa) plus the US.
 */
export const PHONE_COUNTRIES: { code: CountryCode; name: string; flag: string }[] = [
  { code: "NG", name: "Nigeria", flag: "🇳🇬" },
  { code: "GH", name: "Ghana", flag: "🇬🇭" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦" },
  { code: "US", name: "United States", flag: "🇺🇸" },
];

export function dialCode(country: CountryCode): string {
  return `+${getCountryCallingCode(country)}`;
}

export type PhoneParseResult =
  | { valid: true; e164: string; national: string; country: CountryCode | undefined }
  | { valid: false; reason: "empty" | "invalid" };

/** Parse a user-typed number in the context of `country`. Accepts local (080…) or international (+234…) forms. */
export function parsePhone(input: string, country: CountryCode): PhoneParseResult {
  const trimmed = input.trim();
  if (!trimmed) return { valid: false, reason: "empty" };
  const parsed = parsePhoneNumberFromString(trimmed, country);
  if (!parsed || !parsed.isValid()) return { valid: false, reason: "invalid" };
  return {
    valid: true,
    e164: parsed.number,
    national: parsed.formatNational(),
    country: parsed.country,
  };
}

/** Format as the user types, e.g. "0803 123 4567". */
export function formatAsYouType(input: string, country: CountryCode): string {
  return new AsYouType(country).input(input);
}
