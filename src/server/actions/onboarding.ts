"use server";

import { z } from "zod";

import { postLoginPath } from "@/lib/auth/access";
import { contextFromUser } from "@/lib/auth/context";
import { addressSchema, notificationPrefsSchema, type AuthActionResult } from "@/lib/auth/schemas";
import { onboardingFinishPath } from "@/lib/auth-flows/flows";
import { AUTH_UNAVAILABLE, authConfigured } from "@/server/auth/availability";
import { userDb } from "@/server/db";
import { consume, limitKey, tooManyMessage, type LimitRule } from "@/server/security/rate-limit";

/**
 * First-run onboarding for customers (Phase 2 rule 2): first address, notification
 * preferences, then finish. Everything runs as the signed-in user, so RLS and the column
 * grants on `profiles` and `addresses` apply.
 */

type Result = AuthActionResult;

/** Generous: these are the person's own settings, the limit only stops scripted abuse. */
const ONBOARDING_WRITES: LimitRule = { max: 30, windowSeconds: 10 * 60 };

const NOT_SIGNED_IN: Result = {
  status: "error",
  code: "not_signed_in",
  message: "Your session has ended. Please sign in again.",
};

async function signedIn() {
  const supabase = await userDb();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const r = await consume(limitKey("onboarding", data.user.id), ONBOARDING_WRITES);
  return { supabase, user: data.user, limit: r };
}

function failed(where: string, code: string | undefined): Result {
  console.error(JSON.stringify({ level: "error", msg: "onboarding_write_failed", where, code: code ?? null }));
  return { status: "error", message: "We couldn't save that. Please try again, or skip this step for now." };
}

export async function saveFirstAddress(input: unknown): Promise<Result> {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]> };
  }
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const s = await signedIn();
  if (!s) return NOT_SIGNED_IN;
  if (!s.limit.ok)
    return {
      status: "rate_limited",
      message: tooManyMessage(s.limit.retryAfterSeconds),
      retryAfterSeconds: s.limit.retryAfterSeconds,
    };

  const a = parsed.data;
  // One default address per person (unique index): the new one takes over.
  const { error: clearError } = await s.supabase
    .from("addresses")
    .update({ is_default: false })
    .eq("user_id", s.user.id)
    .eq("is_default", true);
  if (clearError) return failed("clear_default", clearError.code);

  const { error } = await s.supabase.from("addresses").insert({
    user_id: s.user.id,
    label: a.label,
    contact_name: a.contactName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 ?? null,
    city: a.city,
    region: a.region ?? null,
    country_code: a.countryCode,
    is_default: true,
  });
  if (error) return failed("insert_address", error.code);
  return { status: "ok", message: "Address saved. It's ready for your first booking." };
}

export async function saveNotificationPrefs(input: unknown): Promise<Result> {
  const parsed = notificationPrefsSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: "Those preferences didn't look right. Please try again." };
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const s = await signedIn();
  if (!s) return NOT_SIGNED_IN;
  if (!s.limit.ok)
    return {
      status: "rate_limited",
      message: tooManyMessage(s.limit.retryAfterSeconds),
      retryAfterSeconds: s.limit.retryAfterSeconds,
    };

  const { error } = await s.supabase.from("profiles").update({ notification_prefs: parsed.data }).eq("id", s.user.id);
  if (error) return failed("notification_prefs", error.code);
  return { status: "ok", message: "Preferences saved. You can change them any time in your account." };
}

export async function finishOnboarding(): Promise<Result> {
  if (!authConfigured()) return AUTH_UNAVAILABLE;
  const s = await signedIn();
  if (!s) return NOT_SIGNED_IN;
  if (!s.limit.ok)
    return {
      status: "rate_limited",
      message: tooManyMessage(s.limit.retryAfterSeconds),
      retryAfterSeconds: s.limit.retryAfterSeconds,
    };

  const { error } = await s.supabase
    .from("profiles")
    .update({ onboarded_at: new Date().toISOString() })
    .eq("id", s.user.id)
    .is("onboarded_at", null);
  if (error) return failed("onboarded_at", error.code);

  const { data: aal } = await s.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const ctx = contextFromUser(s.user, aal?.currentLevel);
  const destination = postLoginPath(ctx, { onboarded: true });
  return { status: "ok", redirectTo: onboardingFinishPath(destination, ctx.approvals.merchant) };
}
