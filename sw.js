const CACHE = 'vrfc-shell-v32-20261204';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './vrfc-emblem.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const URLS = ASSETS.map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(URLS.map(url => new Request(url, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('vrfc-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(async () => { await self.clients.claim(); const windows = await self.clients.matchAll({type: 'window'}); await Promise.all(windows.filter(client => client.url.startsWith(self.registration.scope)).map(client => client.navigate(client.url))); }));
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
    return response.ok ? response : null;
  }).catch(() => null);
  event.waitUntil(update.then(() => undefined));
  const navigation = event.request.mode === 'navigate';
  event.respondWith(caches.open(CACHE).then(async cache => navigation
    ? (await update) || (await cache.match(key)) || Response.error()
    : (await cache.match(key)) || (await update) || Response.error()));
});
