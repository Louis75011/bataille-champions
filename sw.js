/*
 * Service worker de Bataille des Champions.
 * - Coquille locale : mise en cache à l'installation, servie d'abord depuis le cache.
 * - Ressources externes (Tailwind CDN, polices) : servies depuis le cache puis rafraîchies en arrière-plan.
 * Pour forcer une mise à jour chez tous les joueurs, incrémenter VERSION.
 */
const VERSION = 'v4';
const CACHE = `champions-${VERSION}`;
const CACHEABLE_HOSTS = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com'];
const SHELL = [
  './',
  'index.html',
  'js/jeu-1.js',
  'js/jeu-2.js',
  'js/jeu-3.js',
  'js/jeu-4.js',
  'js/jeu-5.js',
  'manifest.webmanifest',
  'icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  if (sameOrigin) {
    // Réseau d'abord pour la page (nouvelle version dès qu'elle existe), cache en secours hors ligne.
    if (req.mode === 'navigate') {
      event.respondWith(
        fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('index.html', copy));
            return res;
          })
          .catch(() => caches.match('index.html'))
      );
      return;
    }
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
    return;
  }

  // Ressources externes : seules les bibliothèques et polices sont mises en cache.
  // Le courtier du duel en ligne (identifiants, signalisation) ne doit jamais l'être.
  if (!CACHEABLE_HOSTS.includes(url.hostname)) return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((hit) => {
        const network = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || network;
      })
    )
  );
});
