/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist } from "serwist";

/**
 * JMS service worker (Serwist).
 * - Precaches the app shell (build output + the /~offline page).
 * - Fonts and images: cache-first / stale-while-revalidate (from defaultCache).
 * - API: network-first with a short timeout; auth, payments and webhooks are never cached.
 * - Documents that fail offline fall back to the branded /~offline page.
 *
 * Platform note: Background Sync is not available on iOS, so the rider outbox (Phase 6)
 * flushes from the page on `online` and on app resume rather than relying on `sync` events.
 */

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const SHARE_CACHE = "jms-share-target";

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Updates wait until the user taps "Reload" in the update toast (see PwaProvider).
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      // Never cache anything that carries credentials or money.
      matcher: ({ url, sameOrigin }) =>
        sameOrigin && /^\/(api\/(auth|payments|webhooks|push)|auth)\//.test(url.pathname),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url, sameOrigin, request }) =>
        sameOrigin && url.pathname.startsWith("/api/") && request.method === "GET",
      handler: new NetworkFirst({
        cacheName: "jms-api",
        networkTimeoutSeconds: 6,
        plugins: [new ExpirationPlugin({ maxEntries: 64, maxAgeSeconds: 24 * 60 * 60 })],
      }),
    },
    {
      // Self-hosted fonts emitted by next/font.
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/_next/static/media/"),
      handler: new CacheFirst({
        cacheName: "jms-fonts",
        plugins: [new ExpirationPlugin({ maxEntries: 16, maxAgeSeconds: 365 * 24 * 60 * 60 })],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

// Web Share Target (manifest share_target → POST /app/share). Files are stashed in a
// cache and the user is redirected to a page that reads them back.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.pathname !== "/app/share") return;
  event.respondWith(
    (async () => {
      const form = await event.request.formData();
      const files = form.getAll("images").filter((f): f is File => f instanceof File);
      const cache = await caches.open(SHARE_CACHE);
      for (const key of await cache.keys()) await cache.delete(key);
      await Promise.all(
        files.slice(0, 10).map((file, i) =>
          cache.put(
            `/__shared/${i}`,
            new Response(file, {
              headers: { "content-type": file.type, "x-filename": encodeURIComponent(file.name) },
            }),
          ),
        ),
      );
      const params = new URLSearchParams();
      for (const key of ["title", "text", "url"]) {
        const v = form.get(key);
        if (typeof v === "string" && v) params.set(key, v);
      }
      params.set("files", String(Math.min(files.length, 10)));
      return Response.redirect(`/app/share?${params.toString()}`, 303);
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

type JmsPushPayload = {
  title?: string;
  body?: string;
  deepLink?: string;
  actions?: Array<{ action: string; title: string }>;
};

function internalPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/app/notifications";
  try {
    const url = new URL(value, self.location.origin);
    return url.origin === self.location.origin ? `${url.pathname}${url.search}${url.hash}` : "/app/notifications";
  } catch {
    return "/app/notifications";
  }
}

self.addEventListener("push", (event) => {
  let payload: JmsPushPayload = {};
  try {
    payload = event.data?.json() as JmsPushPayload;
  } catch {
    // A malformed payload still gets a useful, safe notification.
  }
  const actions = Array.isArray(payload.actions)
    ? payload.actions
        .slice(0, 2)
        .filter((item) => item && typeof item.action === "string" && typeof item.title === "string")
    : undefined;
  const deepLink = internalPath(payload.deepLink);
  const notificationOptions = {
    body: payload.body?.slice(0, 110) || "There is a new update in your JMS account.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { deepLink },
    actions,
  } as NotificationOptions & { actions?: Array<{ action: string; title: string }> };
  event.waitUntil(self.registration.showNotification(payload.title?.slice(0, 40) || "JMS update", notificationOptions));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(internalPath(event.notification.data?.deepLink), self.location.origin).href;
  event.waitUntil(
    (async () => {
      const openWindows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const client = openWindows.find((candidate) => {
        try {
          return new URL(candidate.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });
      if (client && "navigate" in client) {
        await client.navigate(target);
        await client.focus();
      } else {
        await self.clients.openWindow(target);
      }
    })(),
  );
});

serwist.addEventListeners();
