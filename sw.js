// Sterehi : fonctionnement hors connexion.
// Ce fichier ne touche jamais aux recettes ni aux photos, seulement aux fichiers de l'application.
const VERSION = '1.0.2';
const CACHE = 'mes-petits-plats-' + VERSION;
const FICHIERS = ['index.html', 'style.css', 'app.js', 'moteur.js', 'base.js', 'manifest.webmanifest', 'yeseva.woff2', 'figtree.woff2', 'icone-180.png', 'icone-192.png', 'icone-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith('mes-petits-plats-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'installer') self.skipWaiting();
  if (e.data === 'version') e.ports[0]?.postMessage(VERSION);
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const r = await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    return r || fetch(e.request);
  }));
});
