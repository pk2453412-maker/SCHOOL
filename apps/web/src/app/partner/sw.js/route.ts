const worker = [
  'const SHELL_CACHE = "arclivo-partner-shell-v2";',
  'const ASSET_CACHE = "arclivo-partner-assets-v2";',
  'const OFFLINE_URL = "/partner/offline";',
  'self.addEventListener("install", (event) => event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.add(OFFLINE_URL))));',
  'self.addEventListener("activate", (event) => event.waitUntil((async () => {',
  '  const keys = await caches.keys();',
  '  await Promise.all(keys.filter((key) => key.startsWith("arclivo-partner-") && key !== SHELL_CACHE && key !== ASSET_CACHE).map((key) => caches.delete(key)));',
  '  await self.clients.claim();',
  '})()));',
  'self.addEventListener("message", (event) => { if (event.data?.type === "SKIP_WAITING") void self.skipWaiting(); });',
  'self.addEventListener("fetch", (event) => {',
  '  const url = new URL(event.request.url);',
  '  if (url.origin !== self.location.origin || event.request.method !== "GET") return;',
  '  const publicAsset = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/partner/icons/");',
  '  if (publicAsset) {',
  '    event.respondWith((async () => {',
  '      const cache = await caches.open(ASSET_CACHE);',
  '      const cached = await cache.match(event.request);',
  '      const update = fetch(event.request).then((response) => { if (response.ok && response.type === "basic") void cache.put(event.request, response.clone()).catch(() => undefined); return response; });',
  '      return cached || update;',
  '    })());',
  '    return;',
  '  }',
  '  if (event.request.mode !== "navigate" || !url.pathname.startsWith("/partner/")) return;',
  '  event.respondWith(fetch(event.request, { cache: "no-store" }).catch(async () => {',
  '    const cache = await caches.open(SHELL_CACHE);',
  '    return (await cache.match(OFFLINE_URL)) || new Response("Offline. Reconnect to continue.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });',
  '  }));',
  '});',
].join("\n");

export function GET() {
  return new Response(worker, { headers: {
    "Content-Type": "text/javascript; charset=utf-8",
    "Service-Worker-Allowed": "/partner/",
    "Cache-Control": "no-cache",
  } });
}
