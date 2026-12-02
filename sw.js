// iyigiy service worker: ana ekrana eklenen uygulama için.
// Sayfalar her zaman ağdan gelir (fiyat ve stok güncel kalsın); bağlantı yoksa çevrimdışı sayfası gösterilir.
// Firebase, görsel ve API isteklerine dokunulmaz.
const CACHE = 'iyigiy-v1';
const OFFLINE = ['/offline.html', '/css/ui.css', '/icons/icon-192.png', '/icons/icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(OFFLINE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.mode !== 'navigate' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).catch(() => caches.match('/offline.html')));
});
