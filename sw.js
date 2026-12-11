/* Forma — çevrimdışı önbellek (yalnızca bağımsız barındırmada kullanılır) */
const CACHE = 'forma-v4';
const LOCAL = ['./', 'index.html', 'data.js', 'core.js', 'ui.js', 'exsteps.js', 'exmedia.js', 'anim3d-props.js', 'anim3d-human.js', 'anim3d-life.js', 'anim3d-mocap.js', 'anim3d.js', 'anim.js', 'workout.js', 'food.js', 'kitchen.js', 'main.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js',
  'https://cdn.jsdelivr.net/npm/htm@3.1.1/dist/htm.umd.js',
  'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...LOCAL, ...CDN])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'api.anthropic.com' || url.hostname.endsWith('openfoodfacts.org')) return;
  // uygulama dosyaları: önce ağ, çevrimdışıysa önbellek; CDN ve yazı tipleri: önce önbellek
  const isLocal = url.origin === self.location.origin;
  if (isLocal) {
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
  } else {
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })));
  }
});
