/* Arclivo School Cloud — Push and public static asset cache. */
const STATIC_CACHE = "arclivo-static-v31";
const STATIC_PATHS = new Set(["/arclivo.svg", "/offline.html", "/offline-retry.js"]);
const IS_LOCAL_DEVELOPMENT = ["localhost", "127.0.0.1", "::1"].includes(self.location.hostname);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        cache.addAll([...STATIC_PATHS].map((path) => new Request(path, { cache: "reload" }))),
      ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      const oldCaches = keys.filter(
        (key) => key.startsWith("arclivo-static-") && key !== STATIC_CACHE,
      );
      await Promise.all(oldCaches.map((key) => caches.delete(key)));
      await self.clients.claim();

      // If a development cache from an older service worker existed, its
      // page chunks may already be in memory. Reload local tabs once after
      // activating this no-dev-cache worker so they fetch a consistent build.
      if (IS_LOCAL_DEVELOPMENT && oldCaches.length > 0) {
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        await Promise.all(
          windows.map((client) =>
            client.url.startsWith(self.registration.scope)
              ? client.navigate(client.url)
              : undefined,
          ),
        );
      }
    }),
  );
});

// Only immutable Next assets and the public app icon are cached. API responses,
// HTML documents, private files, and all authenticated portal data bypass Cache Storage.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(STATIC_CACHE);
        return (await cache.match("/offline.html")) ?? Response.error();
      }),
    );
    return;
  }
  const isImmutableNextAsset = url.pathname.startsWith("/_next/static/");
  // Next.js reuses Webpack chunk URLs during development. Never cache those
  // mutable assets on localhost or a service worker can mix old chunks with a
  // newly compiled app (for example, loading an outdated React runtime).
  if (IS_LOCAL_DEVELOPMENT && isImmutableNextAsset) return;
  if (!isImmutableNextAsset && !STATIC_PATHS.has(url.pathname)) return;

  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === "basic") await cache.put(request, response.clone());
      return response;
    }),
  );
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = {
    title: "School Notification",
    body: "You have a new update.",
    url: "/portal/notifications",
  };
  try {
    const parsed = event.data.json();
    payload = {
      title: parsed.title || payload.title,
      body: parsed.body || payload.body,
      url: parsed.url || payload.url,
    };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      data: { url: payload.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/portal/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client && client.url.includes(targetUrl)) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
