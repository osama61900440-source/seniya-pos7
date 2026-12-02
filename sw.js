self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'አዲስ ዕቃ ወደ ዌብሳይቱ ወጣ', body: event.data.text() };
  }

  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'አዲስ ዕቃ ወጣ';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: typeof payload.icon === 'string' ? payload.icon : undefined,
    badge: typeof payload.icon === 'string' ? payload.icon : undefined,
    image: typeof payload.image === 'string' ? payload.image : undefined,
    tag: typeof payload.tag === 'string' ? payload.tag : undefined,
    renotify: true,
    data: payload.data && typeof payload.data === 'object' ? payload.data : { url: '/?view=store' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data && typeof event.notification.data === 'object' ? event.notification.data : {};
  const rawUrl = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/?view=store';
  const targetUrl = new URL(rawUrl, self.location.origin).toString();
  const storeId = typeof data.storeId === 'string' ? data.storeId : '';
  const productId = typeof data.productId === 'string' ? data.productId : '';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin)) {
          client.postMessage({
            type: 'OPEN_STORE_PRODUCT',
            storeId,
            productId,
            url: rawUrl,
          });
          if ('focus' in client) {
            return client.focus();
          }
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
