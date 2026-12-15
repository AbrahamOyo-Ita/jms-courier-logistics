/**
 * Friendly labels for rows in `auth_events` (the security activity list). Unknown
 * events still render, with a neutral label, so a new event type never breaks the page.
 */
export type AuthEventTone = "neutral" | "success" | "warning" | "danger";

const LABELS: Record<string, { label: string; tone: AuthEventTone }> = {
  sign_in: { label: "Signed in", tone: "success" },
  sign_in_failed: { label: "Failed sign-in attempt", tone: "warning" },
  locked_out: { label: "Sign-in locked after repeated failures", tone: "danger" },
  sign_out: { label: "Signed out", tone: "neutral" },
  sign_out_others: { label: "Signed out of other devices", tone: "neutral" },
  otp_sent: { label: "Phone code sent", tone: "neutral" },
  otp_verified: { label: "Phone code verified", tone: "success" },
  otp_failed: { label: "Wrong phone code entered", tone: "warning" },
  password_reset_requested: { label: "Password reset requested", tone: "neutral" },
  password_changed: { label: "Password changed", tone: "success" },
  mfa_enrolled: { label: "Two-factor authentication turned on", tone: "success" },
  mfa_verified: { label: "Two-factor code verified", tone: "success" },
  mfa_failed: { label: "Wrong two-factor code entered", tone: "warning" },
  mfa_removed: { label: "Two-factor authentication removed", tone: "danger" },
  signed_up: { label: "Account created", tone: "success" },
};

export function authEventLabel(event: string): { label: string; tone: AuthEventTone } {
  return LABELS[event] ?? { label: "Account activity", tone: "neutral" };
}
