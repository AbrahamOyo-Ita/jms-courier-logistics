/**
 * Analytics consent (Nigeria Data Protection Act 2023, Ghana Data Protection Act 2012,
 * and the promise in /legal/cookies). Analytics never starts without an explicit "Allow".
 * The choice is kept on this device only.
 */
export const CONSENT_KEY = "jms-analytics-consent";
export const CONSENT_EVENT = "jms:analytics-consent";
export const OPEN_SETTINGS_EVENT = "jms:open-cookie-settings";

export type Consent = "granted" | "denied";

export function readConsent(): Consent | null {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

export function writeConsent(value: Consent) {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

export const analyticsKey = () => process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
export const analyticsHost = () => process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
