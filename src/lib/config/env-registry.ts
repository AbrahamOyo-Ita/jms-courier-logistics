/**
 * Every environment variable the app reads, in one place (Phase 9 secrets audit).
 *
 * - `.env.example` must list exactly these keys (checked by env-registry.test.ts).
 * - The readiness check (src/server/config/readiness.ts, /admin/launch, /api/health)
 *   reports which services are configured, without ever revealing a value.
 *
 * `need`:
 * - "launch": production does not work properly without it.
 * - "recommended": a fallback exists, but launch should not rely on it.
 * - "optional": a feature that can stay off.
 * - "tooling": build/CLI/CI only; never read by the running app.
 */
export type EnvNeed = "launch" | "recommended" | "optional" | "tooling";

export type EnvVar = {
  key: string;
  service: string;
  need: EnvNeed;
  /** Sent to the browser (NEXT_PUBLIC_*): must never hold a secret. */
  public: boolean;
  secret: boolean;
  note: string;
};

const v = (key: string, service: string, need: EnvNeed, secret: boolean, note: string): EnvVar => ({
  key,
  service,
  need,
  public: key.startsWith("NEXT_PUBLIC_"),
  secret,
  note,
});

export const ENV_VARS: EnvVar[] = [
  // App
  v("NEXT_PUBLIC_SITE_URL", "App", "launch", false, "Canonical URL, e.g. https://www.jmslogistics.com"),
  v("CRON_SECRET", "App", "launch", true, "Protects the scheduled jobs; Vercel Cron sends it automatically"),
  v("ENABLE_DEV_UI", "App", "optional", false, "true serves /dev/ui on a production build (staging only)"),
  v(
    "PORTAL_DEV_PREVIEW",
    "App",
    "optional",
    false,
    "true previews portals without Supabase (local/CI only; ignored on Vercel production)",
  ),
  v("NEXT_PUBLIC_ENABLE_SW_IN_DEV", "App", "optional", false, "true registers the service worker in next dev"),
  v(
    "NEXT_BUILD_DIR",
    "App",
    "tooling",
    false,
    "Build output folder (lets several local dev servers run side by side); leave empty on Vercel",
  ),
  v("NEXT_TSCONFIG", "App", "tooling", false, "TypeScript settings for `pnpm site`, which sets it itself; leave empty"),
  v(
    "SHOW_PLACEHOLDER_CONTENT",
    "App",
    "optional",
    false,
    "true shows labelled placeholder content in a production build (client previews only)",
  ),

  // Supabase
  v("NEXT_PUBLIC_SUPABASE_URL", "Supabase", "launch", false, "Project URL"),
  v("NEXT_PUBLIC_SUPABASE_ANON_KEY", "Supabase", "launch", false, "Anon (public) key; RLS protects the data"),
  v("SUPABASE_SERVICE_ROLE_KEY", "Supabase", "launch", true, "Service role key; server only"),
  v("SUPABASE_SMS_HOOK_SECRET", "Supabase", "launch", true, "Send SMS auth hook secret (v1,whsec_...) for phone OTP"),
  v(
    "NEXT_PUBLIC_AUTH_GOOGLE_ENABLED",
    "Supabase",
    "optional",
    false,
    "true shows Google sign-in (enable the provider in Supabase first)",
  ),
  v("SUPABASE_PROJECT_REF", "Supabase", "tooling", false, "For supabase link / db push"),
  v("SUPABASE_DB_PASSWORD", "Supabase", "tooling", true, "For supabase link / db push"),

  // Contact
  v("NEXT_PUBLIC_CONTACT_PHONE", "Contact", "optional", false, "E.164; defaults to the supplied +234 904 605 8884"),
  v(
    "NEXT_PUBLIC_CONTACT_WHATSAPP",
    "Contact",
    "recommended",
    false,
    "E.164 WhatsApp number; WhatsApp buttons stay hidden until set",
  ),
  v("NEXT_PUBLIC_CONTACT_EMAIL", "Contact", "optional", false, "Defaults to the supplied jmslogistics89@gmail.com"),

  // Maps
  v("NEXT_PUBLIC_MAPBOX_TOKEN", "Mapbox", "launch", false, "Public token restricted to your domains"),
  v("NEXT_PUBLIC_MAPBOX_STYLE", "Mapbox", "optional", false, "Custom style URL; defaults to Mapbox Light"),

  // Payments
  v("PAYSTACK_SECRET_KEY", "Paystack", "launch", true, "NGN payments, refunds, rider payouts"),
  v(
    "PAYSTACK_WEBHOOK_SECRET",
    "Paystack",
    "optional",
    true,
    "Only for Paystack's newer timestamped signature; the classic signature uses the secret key",
  ),
  v("FLUTTERWAVE_SECRET_KEY", "Flutterwave", "launch", true, "GHS and multi-currency payments"),
  v("FLUTTERWAVE_WEBHOOK_HASH", "Flutterwave", "launch", true, "Webhook secret hash (Settings → Webhooks)"),

  // SMS
  v("TERMII_API_KEY", "Termii", "launch", true, "Primary SMS for Nigeria (OTP and tracking alerts)"),
  v("TERMII_SENDER_ID", "Termii", "launch", false, "Approved sender ID, e.g. JMS"),
  v("TERMII_BASE_URL", "Termii", "optional", false, "Account base URL; defaults to https://api.ng.termii.com"),
  v("TWILIO_ACCOUNT_SID", "Twilio", "recommended", false, "Fallback SMS"),
  v("TWILIO_AUTH_TOKEN", "Twilio", "recommended", true, "Fallback SMS"),
  v("TWILIO_FROM_NUMBER", "Twilio", "recommended", false, "Fallback SMS sender number (E.164)"),

  // Passenger transport (PART D)
  v(
    "WHATSAPP_PHONE_NUMBER_ID",
    "WhatsApp",
    "optional",
    false,
    "WhatsApp Cloud API sender for trip alerts; off until set",
  ),
  v("WHATSAPP_ACCESS_TOKEN", "WhatsApp", "optional", true, "WhatsApp Cloud API token"),
  v("WHATSAPP_TRIP_TEMPLATE", "WhatsApp", "optional", false, "Approved template name with one body parameter"),
  v("WHATSAPP_TEMPLATE_LANGUAGE", "WhatsApp", "optional", false, "Template language code; defaults to en"),
  v(
    "FLIGHT_STATUS_API_KEY",
    "Transport",
    "optional",
    true,
    "aviationstack key for air trip status sync; manual updates until set",
  ),

  // Email
  v("RESEND_API_KEY", "Resend", "launch", true, "Transactional email"),
  v("EMAIL_FROM", "Resend", "launch", false, "Verified sender, e.g. JMS <notifications@jmslogistics.com>"),

  // Push
  v("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "Web Push", "launch", false, "npx web-push generate-vapid-keys"),
  v("VAPID_PRIVATE_KEY", "Web Push", "launch", true, "Pair of the public key"),
  v("VAPID_SUBJECT", "Web Push", "launch", false, "mailto:support@jmslogistics.com"),

  // Observability
  v("NEXT_PUBLIC_SENTRY_DSN", "Sentry", "recommended", false, "Error monitoring; off until set"),
  v("SENTRY_AUTH_TOKEN", "Sentry", "tooling", true, "Source map upload at build time"),
  v("SENTRY_ORG", "Sentry", "tooling", false, "Source map upload at build time"),
  v("SENTRY_PROJECT", "Sentry", "tooling", false, "Source map upload at build time"),
  v(
    "NEXT_PUBLIC_POSTHOG_KEY",
    "PostHog",
    "optional",
    false,
    "Product analytics; runs only after a visitor accepts analytics",
  ),
  v("NEXT_PUBLIC_POSTHOG_HOST", "PostHog", "optional", false, "Defaults to https://eu.i.posthog.com"),

  // Marketing
  v("NEXT_PUBLIC_SOCIAL_FACEBOOK", "Social", "optional", false, "https URL; icon hidden until set"),
  v("NEXT_PUBLIC_SOCIAL_X", "Social", "optional", false, "https URL; icon hidden until set"),
  v("NEXT_PUBLIC_SOCIAL_LINKEDIN", "Social", "optional", false, "https URL; icon hidden until set"),
  v("NEXT_PUBLIC_SOCIAL_INSTAGRAM", "Social", "optional", false, "https URL; icon hidden until set"),
  v("NEXT_PUBLIC_STATUS_PAGE_URL", "Social", "optional", false, "Public status page (https)"),
];

export type ServiceStatus = {
  service: string;
  /** The strongest need among the service's variables. */
  need: Exclude<EnvNeed, "tooling">;
  /** Launch or recommended variables that are empty. */
  missing: string[];
  /** For an optional-only service: whether anything is set. */
  enabled: boolean;
  ready: boolean;
};

const RANK = { launch: 0, recommended: 1, optional: 2 } as const;

/** Readiness per service. Values are only tested for presence, never returned. */
export function servicesStatus(env: Record<string, string | undefined>): ServiceStatus[] {
  const set = (k: string) => Boolean(env[k]?.trim());
  const byService = new Map<string, EnvVar[]>();
  for (const e of ENV_VARS)
    if (e.need !== "tooling") byService.set(e.service, [...(byService.get(e.service) ?? []), e]);
  return [...byService.entries()].map(([service, vars]) => {
    const need = vars.map((e) => e.need as keyof typeof RANK).sort((a, b) => RANK[a] - RANK[b])[0];
    const missing = vars.filter((e) => e.need !== "optional" && !set(e.key)).map((e) => e.key);
    const enabled = vars.some((e) => set(e.key));
    return { service, need, missing, enabled, ready: need === "optional" ? true : missing.length === 0 };
  });
}
