"use server";

import { revalidatePath } from "next/cache";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { isStaff, postLoginPath } from "@/lib/auth/access";
import { contextFromUser } from "@/lib/auth/context";
import { changePasswordSchema, totpCodeSchema, type AuthActionResult } from "@/lib/auth/schemas";
import { qrDataUri } from "@/lib/security/qr";
import { enrolTotpSchema, factorIdSchema, loginTotpSchema } from "@/lib/security/schemas";
import { supabaseEnv } from "@/lib/supabase/env";
import { AUTH_UNAVAILABLE, authConfigured, friendlyAuthError } from "@/server/auth/availability";
import { userDb } from "@/server/db";
import { recordAuthEvent } from "@/server/security/audit";
import { AUTH_LIMITS, check, consume, limitKey, tooManyMessage } from "@/server/security/rate-limit";

/**
 * Account security actions (/account/security, /account/security/two-factor,
 * /login/two-factor). All of them run as the signed-in user through the SSR client, so
 * Supabase Auth itself enforces ownership; we add validation, rate limits and the
 * auth_events trail.
 */

const invalid = (error: z.ZodError): AuthActionResult => ({
  status: "invalid",
  fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[] | undefined>,
});

const SIGNED_OUT: AuthActionResult = {
  status: "error",
  code: "signed_out",
  message: "Your session has ended. Please sign in again.",
};

async function currentUser() {
  const supabase = await userDb();
  const { data, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : data.user };
}

async function freshContext(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return contextFromUser(data.user, aal?.currentLevel);
}

/* -------------------------------------------------------------------------------- */
/* Change password                                                                   */
/* -------------------------------------------------------------------------------- */

export async function changePassword(input: unknown): Promise<AuthActionResult> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  // Validate shape first so every flow renders and validates even without a database.
  const shape = changePasswordSchema.safeParse(raw);
  if (!shape.success) return invalid(shape.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;

  const { supabase, user } = await currentUser();
  if (!user) return SIGNED_OUT;
  // Re-check strength with the user's own email as context (no personal words).
  const parsed = changePasswordSchema.safeParse({ ...raw, email: user.email ?? undefined });
  if (!parsed.success) return invalid(parsed.error);

  const failKey = limitKey("pwchange-fail", user.id);
  const locked = await check(failKey, AUTH_LIMITS.loginFailures);
  if (!locked.ok) {
    return {
      status: "rate_limited",
      message: tooManyMessage(locked.retryAfterSeconds),
      retryAfterSeconds: locked.retryAfterSeconds,
    };
  }
  const rl = await consume(limitKey("pwchange", user.id), AUTH_LIMITS.loginPerEmail);
  if (!rl.ok) {
    return {
      status: "rate_limited",
      message: tooManyMessage(rl.retryAfterSeconds),
      retryAfterSeconds: rl.retryAfterSeconds,
    };
  }

  // Re-authenticate with a throwaway client so the current session cookies (and their
  // aal2 level) are untouched, then revoke that extra session straight away.
  const env = supabaseEnv()!;
  const probe = createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const credentials = user.email
    ? { email: user.email, password: parsed.data.current }
    : user.phone
      ? { phone: user.phone, password: parsed.data.current }
      : null;
  if (!credentials) return { status: "error", message: "This account has no email or phone to confirm your password." };
  const { error: authError } = await probe.auth.signInWithPassword(credentials);
  if (authError) {
    if (authError.code === "invalid_credentials") {
      await consume(failKey, AUTH_LIMITS.loginFailures);
      await recordAuthEvent({
        event: "sign_in_failed",
        userId: user.id,
        email: user.email,
        meta: { context: "password_change" },
      });
      return { status: "invalid", fieldErrors: { current: ["That isn't your current password."] } };
    }
    return { status: "error", message: friendlyAuthError(authError.code) };
  }
  await probe.auth.signOut({ scope: "local" });

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password" || error.code === "weak_password") {
      return { status: "invalid", fieldErrors: { password: [friendlyAuthError(error.code)] } };
    }
    if (error.code === "insufficient_aal") {
      return {
        status: "error",
        code: error.code,
        message: "Verify with your authenticator app first, then change your password.",
      };
    }
    if (error.code === "reauthentication_needed") {
      return {
        status: "error",
        code: error.code,
        message: "For your security, sign out and sign in again, then change your password.",
      };
    }
    return { status: "error", message: friendlyAuthError(error.code) };
  }

  // A new password should end every other session (someone else may know the old one).
  const { error: othersError } = await supabase.auth.signOut({ scope: "others" });
  await recordAuthEvent({
    event: "password_changed",
    userId: user.id,
    email: user.email,
    meta: { signed_out_others: !othersError },
  });
  revalidatePath("/account/security");
  return {
    status: "ok",
    message: othersError
      ? "Password changed."
      : "Password changed. Other devices have been signed out; this one stays signed in.",
  };
}

/* -------------------------------------------------------------------------------- */
/* Sessions                                                                          */
/* -------------------------------------------------------------------------------- */

export async function signOutOtherDevices(): Promise<AuthActionResult> {
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { supabase, user } = await currentUser();
  if (!user) return SIGNED_OUT;
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return { status: "error", message: friendlyAuthError(error.code) };
  await recordAuthEvent({ event: "sign_out_others", userId: user.id, email: user.email });
  revalidatePath("/account/security");
  return { status: "ok", message: "Other devices have been signed out." };
}

/* -------------------------------------------------------------------------------- */
/* Two-factor: remove                                                                */
/* -------------------------------------------------------------------------------- */

export async function removeTwoFactor(input: unknown): Promise<AuthActionResult> {
  const parsed = factorIdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { supabase, user } = await currentUser();
  if (!user) return SIGNED_OUT;

  const ctx = contextFromUser(user, null);
  if (isStaff(ctx)) {
    return {
      status: "error",
      code: "staff_mfa_required",
      message: "Two-factor authentication is required for JMS staff accounts, so it can't be removed.",
    };
  }
  const { error } = await supabase.auth.mfa.unenroll({ factorId: parsed.data.factorId });
  if (error) {
    if (error.code === "insufficient_aal") {
      return {
        status: "error",
        code: error.code,
        message: "Confirm a code from your authenticator app first, then remove it.",
      };
    }
    return {
      status: "error",
      message: friendlyAuthError(error.code, "We couldn't remove that factor. Please try again."),
    };
  }
  await recordAuthEvent({
    event: "mfa_removed",
    userId: user.id,
    email: user.email,
    meta: { factor_id: parsed.data.factorId },
  });
  revalidatePath("/account/security");
  return { status: "ok", message: "Two-factor authentication has been removed." };
}

/* -------------------------------------------------------------------------------- */
/* Two-factor: enrol                                                                 */
/* -------------------------------------------------------------------------------- */

export type EnrolStartResult =
  | { status: "started"; factorId: string; qrCode: string | null; secret: string }
  | Exclude<AuthActionResult, { status: "ok" }>;

export async function startTotpEnrolment(input: unknown): Promise<EnrolStartResult> {
  const parsed = enrolTotpSchema.safeParse(input ?? {});
  if (!parsed.success) return invalid(parsed.error) as EnrolStartResult;
  if (!authConfigured()) return AUTH_UNAVAILABLE as EnrolStartResult;
  const { supabase, user } = await currentUser();
  if (!user) return SIGNED_OUT as EnrolStartResult;

  const rl = await consume(limitKey("mfa-enrol", user.id), AUTH_LIMITS.mfaVerifyPerUser);
  if (!rl.ok) {
    return {
      status: "rate_limited",
      message: tooManyMessage(rl.retryAfterSeconds),
      retryAfterSeconds: rl.retryAfterSeconds,
    };
  }

  // Clear abandoned (unverified) attempts so the new one doesn't clash with them.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: parsed.data.friendlyName,
    issuer: "JMS Courier & Logistics",
  });
  if (error || !data) {
    if (error?.code === "mfa_factor_name_conflict") {
      return { status: "invalid", fieldErrors: { friendlyName: ["You already use this name. Choose another."] } };
    }
    return { status: "error", message: friendlyAuthError(error?.code, "We couldn't start set-up. Please try again.") };
  }
  return { status: "started", factorId: data.id, qrCode: qrDataUri(data.totp.qr_code), secret: data.totp.secret };
}

export async function verifyTotpEnrolment(input: unknown): Promise<AuthActionResult> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const parsed = totpCodeSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const required = raw.required === true;
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { supabase, user } = await currentUser();
  if (!user) return SIGNED_OUT;

  const rl = await consume(limitKey("mfa", user.id), AUTH_LIMITS.mfaVerifyPerUser);
  if (!rl.ok) {
    return {
      status: "rate_limited",
      message: tooManyMessage(rl.retryAfterSeconds),
      retryAfterSeconds: rl.retryAfterSeconds,
    };
  }
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });
  if (error) {
    await recordAuthEvent({ event: "mfa_failed", userId: user.id, email: user.email, meta: { context: "enrol" } });
    return {
      status: "invalid",
      fieldErrors: { code: [friendlyAuthError("mfa_verification_failed")] },
    };
  }
  await recordAuthEvent({
    event: "mfa_enrolled",
    userId: user.id,
    email: user.email,
    meta: { factor_id: parsed.data.factorId },
  });
  revalidatePath("/account/security");

  const ctx = await freshContext(supabase);
  const redirectTo = required && ctx ? postLoginPath(ctx, { next: parsed.data.next }) : "/account/security";
  return { status: "ok", redirectTo, message: "Two-factor authentication is on." };
}

/* -------------------------------------------------------------------------------- */
/* Two-factor: verify at sign-in                                                     */
/* -------------------------------------------------------------------------------- */

export async function verifyLoginTwoFactor(input: unknown): Promise<AuthActionResult> {
  const parsed = loginTotpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const { supabase, user } = await currentUser();
  if (!user) return SIGNED_OUT;

  const rl = await consume(limitKey("mfa", user.id), AUTH_LIMITS.mfaVerifyPerUser);
  if (!rl.ok) {
    return {
      status: "rate_limited",
      message: tooManyMessage(rl.retryAfterSeconds),
      retryAfterSeconds: rl.retryAfterSeconds,
    };
  }

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { status: "error", message: friendlyAuthError(listError.code) };
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) {
    return { status: "error", code: "no_factor", message: "This account has no authenticator app set up." };
  }

  const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor.id });
  if (challengeError || !challenge) {
    return { status: "error", message: friendlyAuthError(challengeError?.code) };
  }
  const { error } = await supabase.auth.mfa.verify({
    factorId: factor.id,
    challengeId: challenge.id,
    code: parsed.data.code,
  });
  if (error) {
    await recordAuthEvent({ event: "mfa_failed", userId: user.id, email: user.email, meta: { context: "sign_in" } });
    return { status: "invalid", fieldErrors: { code: [friendlyAuthError("mfa_verification_failed")] } };
  }
  await recordAuthEvent({ event: "mfa_verified", userId: user.id, email: user.email });

  const ctx = await freshContext(supabase);
  if (!ctx) return SIGNED_OUT;
  const { data: profile } = await supabase
    .from("profiles")
    .select("phone_verified_at, onboarded_at")
    .eq("id", user.id)
    .maybeSingle();
  return {
    status: "ok",
    redirectTo: postLoginPath(ctx, {
      next: parsed.data.next,
      phoneVerified: profile ? Boolean(profile.phone_verified_at) : undefined,
      onboarded: profile ? Boolean(profile.onboarded_at) : undefined,
    }),
  };
}
