/**
 * Every cookie and piece of device storage the app actually uses, found by reading the
 * code (13 Dec 2026). Keep this in step with the code: when a feature adds storage,
 * add a row here before it ships.
 *
 * - Supabase auth cookies: src/lib/supabase/middleware.ts, server.ts, client.ts (@supabase/ssr).
 * - Local storage keys: src/components/marketing/home/quick-quote.tsx (jms.recentTracking),
 *   src/lib/pwa/platform.ts (jms.install.dismissedAt), src/components/portal/portal-theme.tsx
 *   (jms.portal.theme), src/components/portal/app-shell.tsx (jms.portal.sidebarCollapsed).
 * - Cache Storage and IndexedDB: src/app/sw.ts (Serwist precache, runtime caches and the
 *   expiration plugin's IndexedDB database, share-target cache).
 * - Planned, not active yet: rider offline outbox (IndexedDB, Phase 6), PostHog and
 *   Sentry (env keys exist in .env.example but no SDK is loaded).
 */

export type StorageKind = "Cookie" | "Local storage" | "Cache storage" | "IndexedDB";
export type StorageCategory = "Strictly necessary" | "Functional" | "Analytics";

export type StorageEntry = {
  name: string;
  kind: StorageKind;
  category: StorageCategory;
  purpose: string;
  duration: string;
  /** "planned" rows are listed so the page is honest about what is coming. */
  status: "active" | "planned";
};

export const COOKIE_INVENTORY: StorageEntry[] = [
  {
    name: "sb-<project>-auth-token (may be split into .0, .1)",
    kind: "Cookie",
    category: "Strictly necessary",
    purpose: "Keeps you signed in and lets the server check who you are on each request.",
    duration: "Session refresh; removed when you sign out",
    status: "active",
  },
  {
    name: "sb-<project>-auth-token-code-verifier",
    kind: "Cookie",
    category: "Strictly necessary",
    purpose: "Protects the sign-in flow (email links and password reset) against interception.",
    duration: "Minutes, during sign-in only",
    status: "active",
  },
  {
    name: "jms.recentTracking",
    kind: "Local storage",
    category: "Functional",
    purpose: "Remembers tracking IDs you recently looked up on this device, so you can open them again.",
    duration: "Until you clear it",
    status: "active",
  },
  {
    name: "jms.install.dismissedAt",
    kind: "Local storage",
    category: "Functional",
    purpose: 'Remembers that you closed the "Install JMS" prompt, so we do not keep showing it.',
    duration: "Until you clear it",
    status: "active",
  },
  {
    name: "jms.portal.theme",
    kind: "Local storage",
    category: "Functional",
    purpose: "Remembers light, dark or system theme in your account area.",
    duration: "Until you clear it",
    status: "active",
  },
  {
    name: "jms.portal.sidebarCollapsed",
    kind: "Local storage",
    category: "Functional",
    purpose: "Remembers whether you collapsed the side menu in your account area.",
    duration: "Until you clear it",
    status: "active",
  },
  {
    name: "serwist-precache, jms-fonts, jms-api and page and image caches",
    kind: "Cache storage",
    category: "Strictly necessary",
    purpose:
      "Lets the installed app open quickly and work offline: the app shell, fonts, images and recently viewed pages. Sign-in, payment and push requests are never cached.",
    duration: "Replaced on each app update; API copies expire after 24 hours",
    status: "active",
  },
  {
    name: "jms-share-target",
    kind: "Cache storage",
    category: "Functional",
    purpose: "Briefly holds files you share to JMS from another app until you attach them.",
    duration: "Until the shared files are used",
    status: "active",
  },
  {
    name: "serwist-expiration",
    kind: "IndexedDB",
    category: "Strictly necessary",
    purpose: "Records when cached items were stored, so old copies are removed on time.",
    duration: "Managed automatically",
    status: "active",
  },
  {
    name: "Rider offline outbox",
    kind: "IndexedDB",
    category: "Strictly necessary",
    purpose:
      "Will hold rider actions (scans, photos, delivery confirmations) taken without signal, and send them when the connection returns.",
    duration: "Until the actions are sent",
    status: "planned",
  },
  {
    name: "PostHog product analytics",
    kind: "Cookie",
    category: "Analytics",
    purpose:
      "Will measure how the site is used so we can improve it. Not active today; this policy will be updated, and consent asked where required, before it is switched on.",
    duration: "To be confirmed",
    status: "planned",
  },
];
