"use server";

import { z } from "zod";

import {
  businessSignupSchema,
  email as emailSchema,
  forgotPasswordSchema,
  loginSchema,
  otpSchema,
  personalSignupSchema,
  phoneLoginSchema,
  resetPasswordSchema,
  type AuthActionResult,
} from "@/lib/auth/schemas";
import { siteUrl } from "@/lib/config/brand";
import { businessSignupMetadata, cameFromEmailLink, crossedLockout, personalSignupMetadata } from "@/lib/auth-flows/flows";
import { afterEmailConfirmPath, callbackUrl, confirmUrl } from "@/lib/auth-flows/next-context";
import { redirectAfterSignIn } from "@/lib/auth-flows/session-redirect.server";
import { AUTH_UNAVAILABLE, adminConfigured, authConfigured, friendlyAuthError } from "@/server/auth/availability";
import { adminDb, userDb } from "@/server/db";
import { recordAuthEvent } from "@/server/security/audit";
import { AUTH_LIMITS, check, consume, limitKey, tooManyMessage, type LimitRule } from "@/server/security/rate-limit";
import { requestMeta } from "@/server/security/request-meta";

/**
 * Auth server actions (Phase 2). Each one: validates with the shared Zod schema, says
 * "unavailable" honestly when Supabase isn't configured, rate-limits, logs auth events,
 * and never reveals whether an email or phone has an account.
 */

type Result = AuthActionResult;

const invalid = (error: z.ZodError): Result => ({
  status: "invalid",
  fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[] | undefined>,
});

const limited = (retryAfterSeconds: number): Result => ({
  status: "rate_limited",
  message: tooManyMessage(retryAfterSeconds),
  retryAfterSeconds,
});

/** Consumes every rule; returns the first that is exceeded (all are counted). */
async function consumeAll(rules: [string, LimitRule][]): Promise<Result | null> {
  const results = await Promise.all(rules.map(([key, rule]) => consume(key, rule)));
  const over = results.filter((r) => !r.ok);
  return over.length ? limited(Math.max(...over.map((r) => r.retryAfterSeconds))) : null;
}

async function clientIp(): Promise<string> {
  return (await requestMeta()).ip ?? "unknown";
}

function unexpected(where: string, code: string | undefined): Result {
  console.error(JSON.stringify({ level: "error", msg: "auth_action_failed", where, code: code ?? null }));
  return { status: "error", message: friendlyAuthError(code), code };
}

/** Supabase errors that mean "too many" rather than "wrong". */
function isProviderRateLimit(code: string | undefined): boolean {
  return (
    code === "over_request_rate_limit" || code === "over_sms_send_rate_limit" || code === "over_email_send_rate_limit"
  );
}

// ---------------------------------------------------------------------------------
// Sign in
// ---------------------------------------------------------------------------------

export async function signInWithPassword(input: unknown): Promise<Result> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { email, password, next } = parsed.data;

  // 1. Locked out after repeated failures?
  const lock = await check(limitKey("login-fail", email), AUTH_LIMITS.loginFailures);
  if (!lock.ok) return limited(lock.retryAfterSeconds);

  // 2. Per-IP and per-email request limits.
  const ip = await clientIp();
  const over = await consumeAll([
    [limitKey("login-ip", ip), AUTH_LIMITS.loginPerIp],
    [limitKey("login-email", email), AUTH_LIMITS.loginPerEmail],
  ]);
  if (over) return over;

  // 3. Sign in.
  const supabase = await userDb();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    const code = error?.code;
    if (code === "email_not_confirmed") {
      // Only returned for the right password, so this reveals nothing new.
      return { status: "error", code, message: friendlyAuthError(code) };
    }
    if (isProviderRateLimit(code)) return { status: "error", code, message: friendlyAuthError(code) };
    // 4. Count the failure; lock the email when it crosses the limit.
    const fail = await consume(limitKey("login-fail", email), AUTH_LIMITS.loginFailures);
    await recordAuthEvent({ event: "sign_in_failed", email, meta: { method: "password", code: code ?? null } });
    if (crossedLockout(fail.hits, AUTH_LIMITS.loginFailures.max)) {
      await recordAuthEvent({
        event: "locked_out",
        email,
        meta: { minutes: AUTH_LIMITS.loginFailures.windowSeconds / 60 },
      });
    }
    if (!fail.ok || crossedLockout(fail.hits, AUTH_LIMITS.loginFailures.max)) {
      const retry = (await check(limitKey("login-fail", email), AUTH_LIMITS.loginFailures)).retryAfterSeconds;
      return limited(retry || AUTH_LIMITS.loginFailures.windowSeconds);
    }
    return { status: "error", code: code ?? "invalid_credentials", message: friendlyAuthError("invalid_credentials") };
  }

  // 5. Signed in.
  await recordAuthEvent({ event: "sign_in", userId: data.user.id, email, meta: { method: "password" } });
  return { status: "ok", redirectTo: await redirectAfterSignIn(supabase, data.user, next) };
}

/** Phone sign-in, step 1. Always answers the same way, account or not. */
export async function requestPhoneSignIn(input: unknown): Promise<Result> {
  const parsed = phoneLoginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { phone } = parsed.data;
  const over = await consumeAll([
    [limitKey("otp-send-phone", phone), AUTH_LIMITS.otpSendPerPhone],
    [limitKey("otp-send-ip", await clientIp()), AUTH_LIMITS.otpSendPerIp],
  ]);
  if (over) return over;

  const supabase = await userDb();
  const { error } = await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
  if (error && isProviderRateLimit(error.code))
    return { status: "error", code: error.code, message: friendlyAuthError(error.code) };
  if (error && error.status && error.status >= 500) return unexpected("requestPhoneSignIn", error.code);
  // Unknown numbers get the same answer (no account enumeration).
  await recordAuthEvent({ event: "otp_sent", meta: { purpose: "sign_in", delivered: !error } });
  return {
    status: "ok",
    message: "If this number is linked to a JMS account, we've sent a 6-digit code by SMS.",
  };
}

/** Phone sign-in, step 2. */
export async function verifyPhoneSignIn(input: unknown): Promise<Result> {
  const parsed = otpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { phone, code, next } = parsed.data;
  const r = await consume(limitKey("otp-verify-phone", phone), AUTH_LIMITS.otpVerifyPerPhone);
  if (!r.ok) return limited(r.retryAfterSeconds);

  const supabase = await userDb();
  const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
  if (error || !data.user) {
    await recordAuthEvent({ event: "otp_failed", meta: { purpose: "sign_in", code: error?.code ?? null } });
    return {
      status: "invalid",
      fieldErrors: {
        code: [
          error?.code === "otp_expired"
            ? friendlyAuthError("otp_expired")
            : "That code isn't right. Check it and try again.",
        ],
      },
    };
  }
  await recordAuthEvent({ event: "otp_verified", userId: data.user.id, meta: { purpose: "sign_in" } });
  await recordAuthEvent({ event: "sign_in", userId: data.user.id, email: data.user.email, meta: { method: "phone" } });
  return { status: "ok", redirectTo: await redirectAfterSignIn(supabase, data.user, next) };
}

/** Google sign-in: returns the provider URL; the browser goes there. */
export async function startGoogleSignIn(input: unknown): Promise<Result> {
  const parsed = z.object({ next: z.string().optional() }).safeParse(input ?? {});
  if (!parsed.success) return invalid(parsed.error);
  if (process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED !== "true") {
    return { status: "error", message: "Google sign-in isn't available. Use your email and password instead." };
  }
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const r = await consume(limitKey("login-ip", await clientIp()), AUTH_LIMITS.loginPerIp);
  if (!r.ok) return limited(r.retryAfterSeconds);

  const supabase = await userDb();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(siteUrl(), parsed.data.next), skipBrowserRedirect: true },
  });
  if (error || !data.url) return unexpected("startGoogleSignIn", error?.code);
  return { status: "ok", redirectTo: data.url };
}

// ---------------------------------------------------------------------------------
// Sign up
// ---------------------------------------------------------------------------------

async function signUp(
  emailAddress: string,
  password: string,
  metadata: Record<string, unknown>,
  afterConfirm: string,
): Promise<Result> {
  const r = await consume(limitKey("signup-ip", await clientIp()), AUTH_LIMITS.signupPerIp);
  if (!r.ok) return limited(r.retryAfterSeconds);

  const supabase = await userDb();
  const { data, error } = await supabase.auth.signUp({
    email: emailAddress,
    password,
    options: { data: metadata, emailRedirectTo: confirmUrl(siteUrl(), afterConfirm) },
  });
  if (error) {
    if (error.code === "weak_password")
      return { status: "invalid", fieldErrors: { password: [friendlyAuthError(error.code)] } };
    if (error.code === "signup_disabled" || isProviderRateLimit(error.code))
      return { status: "error", code: error.code, message: friendlyAuthError(error.code) };
    // An existing email must look exactly like a new signup (Supabase also obfuscates it
    // when email confirmation is on), so the person is simply told to check their inbox.
    if (error.code !== "user_already_exists" && error.code !== "email_exists") return unexpected("signUp", error.code);
  }
  await recordAuthEvent({
    event: "signed_up",
    userId: data?.user?.id ?? null,
    email: emailAddress,
    meta: { account_type: metadata.account_type },
  });
  const params = new URLSearchParams({ email: emailAddress, next: afterConfirm });
  return { status: "ok", redirectTo: `/verify-email?${params.toString()}` };
}

export async function signUpPersonal(input: unknown): Promise<Result> {
  const parsed = personalSignupSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  // Honeypot filled in: answer like a success, create nothing.
  if (parsed.data.website) return { status: "ok", redirectTo: `/verify-email` };
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const d = parsed.data;
  return signUp(d.email, d.password, personalSignupMetadata(d), afterEmailConfirmPath("personal", d.next));
}

export async function signUpBusiness(input: unknown): Promise<Result> {
  const parsed = businessSignupSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.website) return { status: "ok", redirectTo: `/verify-email` };
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const d = parsed.data;
  return signUp(d.email, d.password, businessSignupMetadata(d), afterEmailConfirmPath("business", d.next));
}

/** Resends the signup confirmation email. Same answer whether or not the email exists. */
export async function resendSignupEmail(input: unknown): Promise<Result> {
  const parsed = z.object({ email: emailSchema, next: z.string().optional() }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { email, next } = parsed.data;
  const over = await consumeAll([
    [limitKey("email-resend", email), AUTH_LIMITS.resetPerEmail],
    [limitKey("email-resend-ip", await clientIp()), AUTH_LIMITS.otpSendPerIp],
  ]);
  if (over) return over;
  const supabase = await userDb();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: confirmUrl(siteUrl(), next ?? afterEmailConfirmPath("personal")) },
  });
  if (error && isProviderRateLimit(error.code))
    return { status: "error", code: error.code, message: friendlyAuthError(error.code) };
  if (error && error.status && error.status >= 500) return unexpected("resendSignupEmail", error.code);
  return { status: "ok", message: "If this email is waiting for confirmation, a new link is on its way." };
}

// ---------------------------------------------------------------------------------
// Phone verification (signed in)
// ---------------------------------------------------------------------------------

async function signedInUser() {
  const supabase = await userDb();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

const NOT_SIGNED_IN: Result = {
  status: "error",
  code: "not_signed_in",
  message: "Your session has ended. Please sign in again.",
};

export async function sendPhoneCode(input: unknown): Promise<Result> {
  const parsed = phoneLoginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { phone } = parsed.data;
  const { supabase, user } = await signedInUser();
  if (!user) return NOT_SIGNED_IN;

  const over = await consumeAll([
    [limitKey("otp-send-phone", phone), AUTH_LIMITS.otpSendPerPhone],
    [limitKey("otp-send-ip", await clientIp()), AUTH_LIMITS.otpSendPerIp],
  ]);
  if (over) return over;

  // Already verified on this number: nothing to send.
  if (user.phone_confirmed_at && user.phone && `+${user.phone.replace(/^\+/, "")}` === phone) {
    return {
      status: "ok",
      message: "This number is already verified.",
      redirectTo: await redirectAfterSignIn(supabase, user, parsed.data.next),
    };
  }
  const { error } = await supabase.auth.updateUser({ phone });
  if (error) {
    await recordAuthEvent({
      event: "otp_failed",
      userId: user.id,
      meta: { purpose: "phone_change", stage: "send", code: error.code ?? null },
    });
    if (error.code === "phone_exists")
      return { status: "invalid", fieldErrors: { phone: [friendlyAuthError(error.code)] } };
    if (isProviderRateLimit(error.code))
      return { status: "error", code: error.code, message: friendlyAuthError(error.code) };
    return unexpected("sendPhoneCode", error.code);
  }
  await recordAuthEvent({ event: "otp_sent", userId: user.id, meta: { purpose: "phone_change" } });
  return { status: "ok", message: "We've sent a 6-digit code by SMS." };
}

export async function verifyPhoneCode(input: unknown): Promise<Result> {
  const parsed = otpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { phone, code, next } = parsed.data;
  const { supabase, user } = await signedInUser();
  if (!user) return NOT_SIGNED_IN;

  const r = await consume(limitKey("otp-verify-phone", phone), AUTH_LIMITS.otpVerifyPerPhone);
  if (!r.ok) return limited(r.retryAfterSeconds);

  const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "phone_change" });
  if (error || !data.user) {
    await recordAuthEvent({
      event: "otp_failed",
      userId: user.id,
      meta: { purpose: "phone_change", code: error?.code ?? null },
    });
    return {
      status: "invalid",
      fieldErrors: {
        code: [
          error?.code === "otp_expired"
            ? friendlyAuthError("otp_expired")
            : "That code isn't right. Check it and try again.",
        ],
      },
    };
  }
  await recordAuthEvent({ event: "otp_verified", userId: user.id, meta: { purpose: "phone_change" } });
  // The database copies phone_confirmed_at into profiles.phone_verified_at (trigger).
  return { status: "ok", redirectTo: await redirectAfterSignIn(supabase, data.user, next) };
}

// ---------------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------------

/** Always the same answer: never reveals whether an account exists. */
export async function requestPasswordReset(input: unknown): Promise<Result> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { email } = parsed.data;
  const over = await consumeAll([
    [limitKey("reset-email", email), AUTH_LIMITS.resetPerEmail],
    [limitKey("reset-ip", await clientIp()), AUTH_LIMITS.otpSendPerIp],
  ]);
  if (over) return over;

  const supabase = await userDb();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: confirmUrl(siteUrl(), "/reset-password"),
  });
  if (error && error.status && error.status >= 500) return unexpected("requestPasswordReset", error.code);
  await recordAuthEvent({ event: "password_reset_requested", email, meta: { sent: !error } });
  return { status: "ok", message: "If an account exists for that email, we've emailed a link to reset your password." };
}

export async function resetPassword(input: unknown): Promise<Result> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const invite = z.object({ invite: z.boolean().optional() }).safeParse(input).data?.invite === true;
  const next = z.object({ next: z.string().optional() }).safeParse(input).data?.next;
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { supabase, user } = await signedInUser();
  if (!user) {
    return { status: "error", code: "link_expired", message: "Your reset link has expired. Request a new one." };
  }
  // This form does not ask for the current password, so it only works straight after an
  // emailed link. A session left open on a shared computer has to use Account → Security.
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!cameFromEmailLink(level?.currentAuthenticationMethods ?? []))
    return {
      status: "error",
      code: "link_expired",
      message: "Request a new reset link and open it in this browser. If you know your password, change it under Account → Security.",
    };
  const r = await consume(limitKey("password-change", user.id), AUTH_LIMITS.resetPerEmail);
  if (!r.ok) return limited(r.retryAfterSeconds);

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "weak_password" || error.code === "same_password")
      return { status: "invalid", fieldErrors: { password: [friendlyAuthError(error.code)] } };
    // Accounts with two-factor confirm it before the password can change, then come back.
    if (error.code === "insufficient_aal") {
      const back = `/reset-password${invite ? "?invite=1" : next ? `?next=${encodeURIComponent(next)}` : ""}`;
      return { status: "ok", redirectTo: `/login/two-factor?next=${encodeURIComponent(back)}` };
    }
    return unexpected("resetPassword", error.code);
  }
  await recordAuthEvent({
    event: "password_changed",
    userId: user.id,
    email: user.email,
    meta: { via: invite ? "invite" : "recovery" },
  });

  if (invite && adminConfigured()) {
    const { error: inviteError } = await adminDb()
      .from("staff_invites")
      .update({ accepted_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("accepted_at", null);
    if (inviteError)
      console.error(JSON.stringify({ level: "error", msg: "staff_invite_accept_failed", code: inviteError.code }));
  }
  return { status: "ok", redirectTo: await redirectAfterSignIn(supabase, user, next) };
}
