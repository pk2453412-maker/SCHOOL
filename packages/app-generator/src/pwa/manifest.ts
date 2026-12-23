import type { SchoolAppConfig } from "../configuration/school-app-config";

export type PwaManifest = {
  id: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: "standalone";
  background_color: string;
  theme_color: string;
  icons: Array<{ src: string; sizes: string; type: "image/png"; purpose: "any" | "maskable" }>;
};

export function generateAppleTouchIconPath(schoolSlug: string): string {
  return `/app/${schoolSlug}/icons/apple-touch-icon.png`;
}

export function generatePwaManifest(
  config: SchoolAppConfig,
  stableId: string,
  schoolSlug: string,
): PwaManifest {
  const scope = `/app/${schoolSlug}/`;
  return {
    id: stableId,
    name: config.appName,
    short_name: config.shortName,
    description: `Official ${config.appName} application`,
    start_url: `${scope}launch`,
    scope,
    display: "standalone",
    background_color: config.backgroundColor,
    theme_color: config.primaryColor,
    icons: [
      { src: `${scope}icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${scope}icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${scope}icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

export function generateSchoolServiceWorkerScript(input: {
  schoolSlug: string;
  assetVersion: number;
  offlineFallbackUrl?: string;
}): string {
  const cleanSlug = input.schoolSlug.replace(/[^a-z0-9-]/gi, "-").toLowerCase();
  const cachePrefix = `arclivo-pwa-${cleanSlug}-`;
  const cacheName = `${cachePrefix}v${Math.max(1, Math.trunc(input.assetVersion))}`;
  const scope = `/app/${cleanSlug}/`;
  const offlineUrl = input.offlineFallbackUrl ?? "/offline.html";
  const precacheUrls = JSON.stringify([
    offlineUrl,
    "/arclivo.svg",
    `${scope}icons/icon-192.png`,
    `${scope}icons/icon-512.png`,
    `${scope}icons/apple-touch-icon.png`,
  ]);

  return `/* School-isolated PWA Service Worker (${cleanSlug} v${input.assetVersion}) */
const SCHOOL_SCOPE = ${JSON.stringify(scope)};
const CACHE_PREFIX = ${JSON.stringify(cachePrefix)};
const CACHE_NAME = ${JSON.stringify(cacheName)};
const OFFLINE_URL = ${JSON.stringify(offlineUrl)};
const PRECACHE_ASSETS = ${precacheUrls};
const SENSITIVE_PATH_PREFIXES = [
  "/api/",
  "/portal/",
  "/admin/",
  "/school/",
  "/login",
  "/activate",
  "/forgot-password",
  "/logout",
  "/verify-email"
];

function isSchoolCache(key) {
  return key.startsWith(CACHE_PREFIX) && /^v[0-9]+$/.test(key.slice(CACHE_PREFIX.length));
}

function isCacheableStaticRequest(request, url) {
  if (request.method !== "GET") return false;
  if (url.origin !== self.location.origin) return false;
  if (SENSITIVE_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return false;
  if (url.pathname.startsWith("/_next/static/")) return true;
  if (url.pathname === OFFLINE_URL || url.pathname === "/arclivo.svg") return true;
  if (url.pathname.startsWith(SCHOOL_SCOPE + "icons/")) return true;
  return false;
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: "reload" })).catch(() => undefined)
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => isSchoolCache(key) && key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "ACTIVATE_APPROVED_UPDATE" || event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (!event.data || typeof event.data !== "object") return;
  if (event.data.type === "CLEAR_SCHOOL_CACHE") {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter(isSchoolCache).map((key) => caches.delete(key)))
      )
    );
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (SENSITIVE_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(OFFLINE_URL);
        return cached || new Response("Offline — please check your internet connection.", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8" }
        });
      })
    );
    return;
  }

  if (!isCacheableStaticRequest(request, url)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === "basic") {
            void cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => undefined);
      return cached || (await networkPromise) || new Response(null, { status: 504 });
    })
  );
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = {
    title: "School Notification",
    body: "You have a new update.",
    url: "/portal/notifications"
  };
  try {
    const parsed = event.data.json();
    if (parsed && typeof parsed === "object") {
      payload = {
        title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title : payload.title,
        body: typeof parsed.body === "string" && parsed.body.trim() ? parsed.body : payload.body,
        url: typeof parsed.url === "string" && parsed.url.startsWith("/") && !parsed.url.startsWith("//")
          ? parsed.url
          : payload.url
      };
    }
  } catch {
    const rawText = event.data.text();
    if (rawText) payload.body = rawText;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      data: { url: payload.url }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data && typeof event.notification.data.url === "string"
    ? event.notification.data.url
    : "/portal/notifications";
  const targetUrl = rawUrl.startsWith("/") && !rawUrl.startsWith("//")
    ? rawUrl
    : "/portal/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin && clientUrl.pathname === targetUrl && "focus" in client) {
            return client.focus();
          }
        } catch {
          // Ignore malformed client URLs.
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
`;
}
