// public/sw.js
// Unified ULAA service worker for the public site and admin panel.
const USER_ICON = '/icons/user/icon-192.png';
const ADMIN_ICON = '/icons/admin/icon-192.png';

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

// Preserve the existing PWA network pass-through.
self.addEventListener('fetch', () => {});

function notificationPath(link) {
  if (typeof link !== 'string' || !link.trim()) return '/admin';
  try {
    const url = new URL(link, self.location.origin);
    if (url.origin === self.location.origin && !url.pathname.startsWith('//')) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // Invalid links fall back to the signed-in home page.
  }
  return '/admin';
}

self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data?.json() || {};
  } catch {
    // Non-JSON payloads use the defaults below.
  }

  const link = notificationPath(payload.link);
  const icon = /^\/admin(?:[/?#]|$)/.test(link) ? ADMIN_ICON : USER_ICON;
  // send-push currently forwards title, body and link only. A shared fallback
  // tag would replace earlier reminders when several arrive in one minute.
  const tag = typeof payload.tag === 'string' ? payload.tag.trim() : '';
  event.waitUntil(self.registration.showNotification(payload.title || 'ULAA', {
    body: payload.body || 'You have a new notification.',
    icon,
    badge: ADMIN_ICON,
    data: { link },
    ...(tag ? { tag, renotify: true } : {}),
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = self.location.origin + notificationPath(event.notification.data?.link);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Avoid navigating away from an unrelated page or an unsaved call log.
    const existing = windows.find(client => client.url === target && 'focus' in client);
    if (existing) return existing.focus();
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});

// The admin panel syncs the subscription with Supabase on next load.
self.addEventListener('pushsubscriptionchange', event => {
  if (event.newSubscription) return;
  const key = event.oldSubscription?.options?.applicationServerKey;
  if (!key) return;
  event.waitUntil(self.registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  }));
});
