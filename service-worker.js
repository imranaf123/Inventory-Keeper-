// ============================================
// INVENTORY KEEPER - SERVICE WORKER
// Developer: Imran Af
// Version: 2.2.0
// ============================================

const CACHE_NAME = 'inventory-keeper-v2.2.0';
const DYNAMIC_CACHE = 'inventory-keeper-dynamic-v2';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/firebase.js',
  '/calculator.js',
  '/utils.js',
  '/manifest.json',
  '/icon-192.svg',
  '/icon-512.svg',
  '/icon-maskable.svg'
];

// Install event
self.addEventListener('install', event => {
  console.log('[SW] Installing Service Worker v2.2.0...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
      .catch(err => console.error('[SW] Cache install failed:', err))
  );
});

// Activate event
self.addEventListener('activate', event => {
  console.log('[SW] Activating Service Worker...');
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME && name !== DYNAMIC_CACHE)
            .map(name => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;

  if (url.origin.includes('firebase') || 
      url.origin.includes('googleapis') ||
      url.origin.includes('gstatic')) {
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(cachedResponse => {
        if (cachedResponse) {
          event.waitUntil(updateCache(request));
          return cachedResponse;
        }

        return fetch(request)
          .then(response => {
            if (response.status === 200) {
              const responseClone = response.clone();
              caches.open(DYNAMIC_CACHE)
                .then(cache => cache.put(request, responseClone));
            }
            return response;
          })
          .catch(() => {
            if (request.headers.get('accept')?.includes('text/html')) {
              return caches.match('/index.html');
            }
          });
      })
  );
});

// Update cache in background
async function updateCache(request) {
  try {
    const response = await fetch(request);
    if (response.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response);
    }
  } catch (err) {
    // Silently fail
  }
}

// Push notification event
self.addEventListener('push', event => {
  console.log('[SW] Push notification received');
  
  let data = {
    title: '📦 Inventory Keeper',
    body: 'New update available',
    type: 'default',
    tag: 'general',
    data: {}
  };

  try {
    if (event.data) {
      const payload = event.data.json();
      data = { ...data, ...payload };
    }
  } catch (e) {
    console.error('[SW] Error parsing push data:', e);
    if (event.data) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/icon-192.svg',
    badge: '/icon-192.svg',
    tag: data.tag,
    data: data.data || data,
    vibrate: [100, 50, 100, 50, 100],
    requireInteraction: false,
    actions: getNotificationActions(data.type),
    timestamp: Date.now()
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Get notification actions
function getNotificationActions(type) {
  if (type === 'inventory') {
    return [
      { action: 'view', title: '📦 View' },
      { action: 'dismiss', title: '✕ Dismiss' }
    ];
  }
  if (type === 'notebook') {
    return [
      { action: 'open', title: '📝 Open' },
      { action: 'dismiss', title: '✕ Dismiss' }
    ];
  }
  return [
    { action: 'open', title: '📱 Open' },
    { action: 'dismiss', title: '✕ Dismiss' }
  ];
}

// Notification click event
self.addEventListener('notificationclick', event => {
  console.log('[SW] Notification clicked:', event.action);
  event.notification.close();

  const data = event.notification.data || {};
  
  if (event.action === 'dismiss') return;

  let targetUrl = '/index.html';
  
  if (data.type === 'inventory') {
    targetUrl = '/index.html?screen=inventory';
  } else if (data.type === 'notebook') {
    targetUrl = '/index.html?screen=notebook';
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(clientList => {
        for (const client of clientList) {
          if (client.url.includes('index.html') && 'focus' in client) {
            client.postMessage({ type: 'NOTIFICATION_CLICK', data: data });
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});

// Background sync
self.addEventListener('sync', event => {
  console.log('[SW] Background sync:', event.tag);
  
  if (event.tag === 'sync-inventory' || event.tag === 'sync-notebook' || event.tag === 'sync-all') {
    event.waitUntil(syncData(event.tag));
  }
});

async function syncData(tag) {
  try {
    const allClients = await self.clients.matchAll();
    allClients.forEach(client => {
      client.postMessage({ type: `SYNC_${tag.toUpperCase().replace('SYNC-', '')}` });
    });
  } catch (err) {
    console.error('[SW] Sync failed:', err);
  }
}

// Message event
self.addEventListener('message', event => {
  const { type, title, options } = event.data || {};
  
  switch (type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
      
    case 'SHOW_NOTIFICATION':
      if (title) {
        const notifOptions = {
          ...options,
          icon: '/icon-192.svg',
          badge: '/icon-192.svg'
        };
        self.registration.showNotification(title, notifOptions);
      }
      break;
      
    case 'CLEAR_CACHE':
      caches.keys().then(names => {
        names.forEach(name => caches.delete(name));
      });
      break;
  }
});

console.log('[SW] Service Worker v2.2.0 loaded');
