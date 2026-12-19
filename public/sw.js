// Levy Check service worker (BRIEF Phase 5): caches the app shell and data
// so the Pick path works offline after one visit. No user data is cached:
// API calls (/api/*) are never stored.
const CACHE = "levycheck-v2";
const SHELL = ["/", "/check", "/result", "/about", "/scan", "/report", "/report/sent", "/cases"];

/** fetch with a time limit, so one slow request cannot block the install. */
async function fetchWithTimeout(url, ms = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { cache: "no-store", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set();
  await Promise.all(
    SHELL.map(async (path) => {
      try {
        const res = await fetchWithTimeout(path);
        // Always read the body: an unread response can hold a connection open.
        const html = await res.text();
        if (!res.ok) return;
        await cache.put(path, new Response(html, { headers: res.headers }));
        for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(m[1]);
      } catch {
        // Offline, slow or missing page: skip it.
      }
    }),
  );
  await Promise.all(
    [...assets].map(async (url) => {
      try {
        const res = await fetchWithTimeout(url);
        if (res.ok) await cache.put(url, res);
        else await res.arrayBuffer();
      } catch {
        // Skip this file; it is cached later when the page loads it.
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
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
