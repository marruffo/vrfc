const CACHE = 'vrfc-shell-v44-20261205';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './vrfc-emblem.png', './vrfc-splash-emblem.svg', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './vrfc-icon-192.png', './vrfc-icon-512.png'];
const URLS = ASSETS.map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(URLS.map(url => new Request(url, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
// New documents answer immediately; only older app windows need one refresh.
function needsRefresh(client) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = value => { clearTimeout(timer); channel.port1.close(); resolve(value); };
    const timer = setTimeout(() => finish(true), 350);
    channel.port1.onmessage = event => finish(event.data !== CACHE);
    try { client.postMessage('VRFC_SHELL_VERSION', [channel.port2]); } catch(e) { finish(true); }
  });
}
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(key => key.startsWith('vrfc-shell-') && key !== CACHE);
    await self.clients.claim();
    // No first-install reload. No controllerchange reload handler or reload loop.
    if (old.length) {
      const windows = await self.clients.matchAll({type: 'window'});
      await Promise.all(windows.filter(client => client.url.startsWith(self.registration.scope)).map(async client => {
        if (await needsRefresh(client)) { // Never await navigation from activate: its fetch waits for activation.
          client.navigate(client.url).catch(() => {}); }
      }));
    }
    await Promise.all(old.map(key => caches.delete(key)));
  })());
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
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(key);
    if (event.request.mode !== 'navigate') return cached || (await update) || Response.error();
    if (!cached) return (await update) || Response.error();
    // A captive portal or stalled radio must not trap an installed app on its launch screen.
    let timer;
    const deadline = new Promise(resolve => { timer = setTimeout(() => resolve(null), 1800); });
    const fresh = await Promise.race([update, deadline]);
    clearTimeout(timer);
    return fresh || cached;
  }));
});
