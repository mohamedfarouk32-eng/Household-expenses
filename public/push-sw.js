// Push Service Worker for Background Notifications
// Runs even when the browser / PWA is completely closed on mobile!

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Listen for incoming Web Push events from the server
self.addEventListener('push', (event) => {
  let data = {
    title: 'طلبات البيت 🛒',
    body: 'وصلك تحديث جديد من شريكك!',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    data: { url: '/' },
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (err) {
      data.body = event.data.text();
    }
  }

  const title = data.title || 'طلبات البيت 🛒';
  const options = {
    body: data.body || 'تنبيه جديد لقائمة مشتريات البيت',
    icon: data.icon || '/pwa-192x192.png',
    badge: data.badge || '/pwa-192x192.png',
    vibrate: [300, 100, 300, 100, 300],
    tag: data.tag || 'household-push-' + (data.data?.requestId || Date.now()),
    renotify: true,
    requireInteraction: true,
    dir: 'rtl',
    lang: 'ar',
    data: data.data || { url: '/' },
    actions: [
      { action: 'open_app', title: 'عرض الطلبات 🛒' },
      { action: 'dismiss', title: 'إغلاق' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Handle notification tap / click by user
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const notificationData = event.notification.data || {};
  const targetUrl = notificationData.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // If app window is already open, focus it
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      // If app was completely closed, open a new window to the app
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
