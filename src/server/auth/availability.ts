import "server-only";

import type { AuthActionResult } from "@/lib/auth/schemas";
import { supabaseEnv } from "@/lib/supabase/env";

/** Accounts need Supabase. Without it every auth action says so plainly (A1: no fake logic). */
export function authConfigured(): boolean {
  return Boolean(supabaseEnv());
}

/** Admin operations (invites, approvals, audit) also need the service role key. */
export function adminConfigured(): boolean {
  return Boolean(supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export const AUTH_UNAVAILABLE: AuthActionResult = {
  status: "unavailable",
  message: "Accounts aren't open on this site yet. Please try again soon, or contact us and we'll help you ship today.",
};

/** Supabase Auth error codes → messages people can act on. Unknown codes get a safe default. */
export function friendlyAuthError(
  code: string | undefined,
  fallback = "Something went wrong. Please try again.",
): string {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match. Check them and try again.";
    case "email_not_confirmed":
      return "Please confirm your email first. We've sent you a link.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Log in or reset your password.";
    case "phone_exists":
      return "This phone number is already linked to an account.";
    case "weak_password":
      return "Choose a stronger password.";
    case "otp_expired":
      return "That code has expired. Request a new one.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
    case "over_sms_send_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "same_password":
      return "Choose a password you haven't used here.";
    case "mfa_verification_failed":
      return "That code isn't right. Check your authenticator app and try again.";
    case "signup_disabled":
      return "New accounts are paused right now. Please contact us.";
    default:
      return fallback;
  }
}
