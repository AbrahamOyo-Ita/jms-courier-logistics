import { safeNext } from "@/lib/auth/access";

/**
 * Small pure helpers for carrying `?next=` through the auth pages and for explaining to
 * people why they were asked to sign in. Every `next` passes through `safeNext` first, so a
 * crafted link can never send anyone off-site.
 */

export type NextContext = { title: string; description: string } | null;

/** A short banner for the login and signup pages, based on where the person was going. */
export function nextContext(next: string | null | undefined): NextContext {
  const safe = safeNext(next);
  if (!safe) return null;
  const path = safe.split(/[?#]/)[0] ?? "";
  const under = (base: string) => path === base || path.startsWith(base + "/");
  if (under("/ship") || under("/app/ship") || under("/biz/shipments/new"))
    return {
      title: "Sign in to finish booking",
      description: "Your quote is waiting. Sign in or create an account and we'll take you straight back to it.",
    };
  if (under("/track") || under("/app/shipments"))
    return { title: "Sign in to see full tracking", description: "Your account shows every update and document." };
  if (under("/partners/apply"))
    return {
      title: "Sign in to continue your application",
      description: "Your progress is saved to your account, so you can pick up where you left off.",
    };
  if (under("/biz")) return { title: "Sign in to your business account", description: "We'll take you back after." };
  if (under("/admin")) return { title: "JMS staff sign in", description: "Staff accounts need two-factor sign-in." };
  return { title: "Sign in to continue", description: "We'll take you back to the page you were on." };
}

/** Appends a safe `next` (and any extra params) to an auth path. */
export function withNext(path: string, next: string | null | undefined, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(extra);
  const safe = safeNext(next);
  if (safe) params.set("next", safe);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Where the email confirmation link should lead after `/auth/confirm` signs the person in.
 * Phone verification comes first; business accounts then go to KYB upload (Phase 2 rule 2).
 */
export function afterEmailConfirmPath(accountType: "personal" | "business", next?: string | null): string {
  const safe = safeNext(next);
  const after = accountType === "business" ? (safe ?? "/biz/verification") : safe;
  return after ? `/verify-phone?next=${encodeURIComponent(after)}` : "/verify-phone";
}

/** `<site>/auth/confirm?next=…`: the `emailRedirectTo` for signups and resends. */
export function confirmUrl(site: string, next: string): string {
  return `${site.replace(/\/+$/, "")}/auth/confirm?next=${encodeURIComponent(safeNext(next) ?? "/")}`;
}

/** `<site>/auth/callback?next=…`: the OAuth `redirectTo`. */
export function callbackUrl(site: string, next: string | null | undefined): string {
  const safe = safeNext(next);
  return `${site.replace(/\/+$/, "")}/auth/callback${safe ? `?next=${encodeURIComponent(safe)}` : ""}`;
}

/** "a•••@gmail.com": enough to recognise, not enough to harvest from a screenshot. */
export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return email;
  const shown = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${shown}${"•".repeat(Math.max(1, Math.min(4, local.length - shown.length)))}@${domain}`;
}

/** "+234 ••• ••• 4567". */
export function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  if (digits.length < 7) return e164;
  return `+${digits.slice(0, 3)} ••• ••• ${digits.slice(-4)}`;
}

/** Login page `?error=` codes → friendly copy. Unknown codes show nothing. */
export function loginErrorMessage(code: string | null | undefined): string | null {
  switch (code) {
    case "link_expired":
      return "That link has expired or was already used. Sign in, or request a new link.";
    case "oauth_failed":
      return "We couldn't finish signing you in with Google. Please try again, or use your email and password.";
    case "unavailable":
      return "Accounts aren't open on this site yet. Please try again soon.";
    case "signed_out":
      return null;
    default:
      return null;
  }
}
