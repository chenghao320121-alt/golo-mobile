const CACHE = 'golo-shell-v1'
const CACHE_PREFIX = 'golo-shell-'
const shell = ['./','./index.html','./style.css','./main.js','./labels.js','./catalog.js','./route.js','./planner.js','./map.js','./manifest.webmanifest','./icon-192.png','./icon-512.png']

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(shell)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html', {cacheName:CACHE})))
  } else {
    event.respondWith(caches.match(request,{cacheName:CACHE}).then(cached => cached || fetch(request)))
  }
})
