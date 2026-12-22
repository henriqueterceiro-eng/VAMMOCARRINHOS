/* Cache only assets owned by the mechanics app. Cross-origin requests pass through. */
const CACHE = 'vammo-cart-sw-v7';
const ASSETS = [
  'vammo_cart_checkin.html', 'checkin.webmanifest',
  'assets/css/checkin.css', 'assets/css/interface.css',
  'assets/css/nc-workflow.css', 'assets/css/camera-guide.css',
  'assets/js/domain.js', 'assets/js/interface.js', 'assets/js/checkin.js',
  'assets/js/qr-scanner.js', 'assets/vendor/jsQR.js', 'assets/vendor/qrcode.min.js',
  'assets/js/nc-workflow.js', 'assets/js/camera-guide.js',
  'assets/js/nc-checklist.js',
  'assets/js/nc-inbox.js',
  'assets/img/cb45c2ffc504.png', 'assets/img/b7ca51a66c2a.png', 'assets/img/8b6cdbc01fec.png',
  'assets/fonts/fonts.css',
  'assets/fonts/215a93c696f44203.woff2', 'assets/fonts/2515494e8cc2ca07.woff2',
  'assets/fonts/2d797dd8b35dcb34.woff2', 'assets/fonts/3787a5a419171630.woff2',
  'assets/fonts/4b52ddd4836b592d.woff2', 'assets/fonts/7fff1bb22e5773f0.woff2',
  'assets/fonts/aa01966de3f608a7.woff2', 'assets/fonts/b0a8ad37ac45f5fb.woff2',
  'assets/fonts/cd759df8ef9efc98.woff2'
].map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('vammo-cart-sw-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const aliases = ['mecanico', 'checkin'].map(path => new URL(path, self.registration.scope).href);
  const key = aliases.includes(url.origin + url.pathname)
    ? new URL('vammo_cart_checkin.html', self.registration.scope).href
    : url.origin + url.pathname;
  if (!ASSETS.includes(key)) return;
  event.respondWith(fetch(request, { cache: 'no-cache' }).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(key, copy)));
      return response;
    }
    return caches.match(key).then(hit => hit || response);
  }).catch(() => caches.match(key).then(hit => hit || Response.error())));
});
