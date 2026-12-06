/* Seniya web — safe service worker.
   - Works under any sub-path (e.g. /seniya-pos7/): everything is resolved against the SW scope.
   - Never serves a blank / error / opaque response from cache.
   - Network-first for pages, so a new deployment shows up immediately; cache is only an offline fallback.
   - Old caches are deleted on activate; a new worker takes over at once (no stuck old version). */
const VERSION = 'seniya-web-v3';
const SCOPE = self.registration.scope;

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try { const keys = await caches.keys(); await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))); } catch (e) {}
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.type === 'CLEAR_CACHES') event.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))));
});

const OFFLINE_HTML = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ኦፍላይን</title><body style="font-family:sans-serif;background:#fff;color:#0f172a;text-align:center;padding:40px 16px"><h2>📴 ኢንተርኔት የለም</h2><p>ግንኙነትዎን አረጋግጠው ገጹን ያድሱ።</p><button style="padding:12px 20px;border:0;border-radius:10px;background:#d97706;color:#fff;font-weight:700" onclick="location.reload()">🔄 እንደገና ሞክር</button></body>';

async function goodForCache(res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return false;
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return false;
  try { const t = await res.clone().text(); return t.length > 500 && t.indexOf('id="root"') >= 0; } catch (e) { return false; }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;            // assets/API/Firestore: never intercepted
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !req.url.startsWith(SCOPE)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const key = SCOPE; // one shell for every ?store= link
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const res = await fetch(req, { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
      if (await goodForCache(res)) cache.put(key, res.clone()).catch(() => {});
      if (res && res.status < 500) return res;
      throw new Error('bad status');
    } catch (e) {
      const cached = await cache.match(key);
      if (cached && (await goodForCache(cached))) return cached;
      return new Response(OFFLINE_HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try { payload = event.data.json(); } catch { payload = { title: 'አዲስ ዕቃ ወደ ዌብሳይቱ ወጣ', body: event.data.text() }; }
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'አዲስ ዕቃ ወጣ';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: typeof payload.icon === 'string' ? payload.icon : undefined,
    badge: typeof payload.icon === 'string' ? payload.icon : undefined,
    image: typeof payload.image === 'string' ? payload.image : undefined,
    tag: typeof payload.tag === 'string' ? payload.tag : undefined,
    renotify: true,
    data: payload.data && typeof payload.data === 'object' ? payload.data : { url: '?view=store' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data && typeof event.notification.data === 'object' ? event.notification.data : {};
  const raw = typeof data.url === 'string' && data.url ? data.url : '?view=store';
  const targetUrl = new URL(raw.replace(/^\//, ''), SCOPE).toString();   // sub-path safe
  const storeId = typeof data.storeId === 'string' ? data.storeId : '';
  const productId = typeof data.productId === 'string' ? data.productId : '';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const client of list) {
      if (client.url.startsWith(SCOPE)) {
        client.postMessage({ type: 'OPEN_STORE_PRODUCT', storeId, productId, url: raw });
        if ('focus' in client) return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    return undefined;
  }));
});
