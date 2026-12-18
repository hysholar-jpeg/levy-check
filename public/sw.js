// Levy Check service worker (BRIEF Phase 5): caches the app shell and data
// so the Pick path works offline after one visit. No user data is cached:
// API calls (/api/*) are never stored.
const CACHE = "levycheck-v1";
const SHELL = ["/", "/check", "/result", "/about", "/scan", "/report", "/cases"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const path of SHELL) {
        try {
          const res = await fetch(path, { cache: "no-store" });
          if (!res.ok) continue;
          await cache.put(path, res.clone());
          // Also cache the scripts and styles each page needs.
          const html = await res.text();
          const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1]);
          await Promise.all(
            [...new Set(assets)].map((url) => cache.add(url).catch(() => undefined)),
          );
        } catch {
          // Offline or page missing: skip it.
        }
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Hashed static files never change: cache first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  // Pages and page data: network first, cached copy when offline.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        const exact = await cache.match(req);
        if (exact) return exact;
        if (req.mode === "navigate") {
          return (await cache.match(url.pathname)) || (await cache.match("/")) || Response.error();
        }
        return Response.error();
      }),
  );
});
