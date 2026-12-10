/* BodyTrack — service worker: guarda o app no celular para funcionar sem internet.
   Atualiza sozinho: abre rápido do cache e baixa a versão nova em segundo plano. */
const CACHE = 'bodytrack-v1'
const FILES = ['./', './index.html', './app.js', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' }))))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('bodytrack-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  const target = req.mode === 'navigate' ? new Request(new URL('./index.html', self.registration.scope).href) : req
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(target, { ignoreSearch: true })
    const net = fetch(target).then(res => { if (res.ok) cache.put(target, res.clone()); return res }).catch(() => null)
    if (hit) { e.waitUntil(net); return hit }
    return (await net) || Response.error()
  }))
})
