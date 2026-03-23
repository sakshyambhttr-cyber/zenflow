/* ═══════════════════════════════════════════════════════
   ZenFlow Service Worker v1
   © 2024–2026 Ishmayi. All rights reserved.
   Handles: offline caching, push notifications, background sync
═══════════════════════════════════════════════════════ */

const CACHE_NAME = 'zenflow-v1';
const OFFLINE_SHELL = [
  './app.html',
  './css/shared.css',
  './manifest.json'
];

/* ─── INSTALL: cache the app shell ─── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(OFFLINE_SHELL);
    }).then(() => self.skipWaiting())
  );
});

/* ─── ACTIVATE: clean old caches ─── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* ─── FETCH: network-first with cache fallback ─── */
self.addEventListener('fetch', event => {
  // Skip non-GET, non-http requests
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith('http')) return;

  // For API calls (weather, unsplash images) — network only, no cache
  const url = new URL(event.request.url);
  const isExternal = url.hostname !== self.location.hostname;
  if (isExternal) {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response('', { status: 408, statusText: 'Offline' })
      )
    );
    return;
  }

  // For app files — cache-first, network fallback
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Cache successful responses
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        // Offline fallback for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('./app.html');
        }
      });
    })
  );
});

/* ─── PUSH NOTIFICATIONS ─── */
self.addEventListener('push', event => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'ZenFlow';
  const options = {
    body: data.body || 'Time to focus!',
    icon: './icons/icon-192.png',
    badge: './icons/icon-72.png',
    vibrate: [200, 100, 200],
    data: { url: data.url || './app.html' },
    actions: [
      { action: 'open', title: '▶ Open ZenFlow' },
      { action: 'dismiss', title: 'Dismiss' }
    ],
    tag: 'zenflow-timer',
    renotify: true
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

/* ─── NOTIFICATION CLICK ─── */
self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      // Focus existing window if open
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      // Otherwise open new window
      return clients.openWindow('./app.html');
    })
  );
});

/* ─── TIMER ALARM (from main thread via postMessage) ─── */
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'TIMER_COMPLETE') {
    const { phase, message } = event.data;
    self.registration.showNotification('ZenFlow — ' + (phase === 'focus' ? '🎯 Focus complete!' : '☕ Break time!'), {
      body: message || (phase === 'focus' ? 'Session done. Take a break.' : 'Break over. Back to focus.'),
      icon: './icons/icon-192.png',
      badge: './icons/icon-72.png',
      vibrate: [200, 100, 200, 100, 200],
      tag: 'zenflow-timer',
      renotify: true,
      requireInteraction: false,
      silent: false
    });
  }
});
