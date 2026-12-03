const CACHE = 'vrfc-shell-v15-20261202';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './vrfc-emblem.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const URLS = ASSETS.map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(URLS.map(url => new Request(url, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('vrfc-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.hash = ''; url.search = '';
  if (!URLS.includes(url.href)) return;
  const key = (url.href === self.registration.scope || url.pathname.endsWith('/index.html'))
    ? new URL('./index.html', self.registration.scope).href : url.href;
  const update = caches.open(CACHE).then(async cache => {
    const response = await fetch(new Request(key, {cache: 'no-cache'}));
    if (response.ok && response.type !== 'opaque') await cache.put(key, response.clone());
    return response;
  }).catch(() => null);
  event.waitUntil(update.then(() => undefined));
  event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(key)) || (await update) || Response.error()));
});
