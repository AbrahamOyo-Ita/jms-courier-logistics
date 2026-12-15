import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import { postLoginPath } from "@/lib/auth/access";
import { contextFromUser } from "@/lib/auth/context";

/**
 * After any successful sign-in (password, phone code, email link, OAuth, password reset)
 * work out where the person goes: their profile's first-run state plus the shared
 * `postLoginPath` rules (staff 2FA, safe `next`, phone verification, onboarding, home).
 */
export async function redirectAfterSignIn(
  // Untyped client: the generated Database types don't include the Phase 2 tables yet.
  supabase: SupabaseClient,
  user: User,
  next: string | null | undefined,
): Promise<string> {
  const [{ data: aal }, { data: profile }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.from("profiles").select("phone_verified_at, onboarded_at").eq("id", user.id).maybeSingle(),
  ]);
  const p = profile as { phone_verified_at: string | null; onboarded_at: string | null } | null;
  return postLoginPath(contextFromUser(user, aal?.currentLevel), {
    next,
    // No profile row (should not happen) means we can't tell; don't block on it.
    phoneVerified: p ? Boolean(p.phone_verified_at || user.phone_confirmed_at) : undefined,
    onboarded: p ? Boolean(p.onboarded_at) : undefined,
  });
}
