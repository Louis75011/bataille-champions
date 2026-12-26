/*
 * Service worker de Bataille des Champions.
 * - Coquille locale : mise en cache à l'installation, servie d'abord depuis le cache.
 * - PeerJS (duel en ligne) : mis en cache à la première utilisation.
 * Pour forcer une mise à jour chez tous les joueurs, incrémenter VERSION.
 */
const VERSION = 'v5.6.0';
const CACHE = `champions-${VERSION}`;
const CACHEABLE_HOSTS = ['unpkg.com'];
const SHELL = [
  './',
  'index.html',
  'css/tailwind.css',
  'js/socle.js',
  'js/jeu-1.js',
  'js/jeu-2.js',
  'js/jeu-3.js',
  'js/jeu-4.js',
  'js/jeu-5.js',
  'js/jeu-6.js',
  'js/records.js',
  'js/equipes_ia.js',
  'js/equipes.js',
  'js/course.js',
  'js/bande.js',
  'js/guide.js',
  'js/parcours.js',
  'js/tournoi.js',
  'js/aventure.js',
  'js/musique.js',
  'js/apercus.js',
  'polices/polices.css', 'polices/press-start-2p-400.woff2', 'polices/inter-400.woff2', 'polices/inter-600.woff2', 'polices/inter-800.woff2', 'polices/caveat-700.woff2',
  'manifest.webmanifest',
  'icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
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
    // ignoreSearch: the pages ask for js/xxx.js?v=4.5, the cache keeps them without the query
    event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
    return;
  }

  // Ressources externes : seule la bibliothèque du duel en ligne est mise en cache.
  // Le courtier du duel en ligne (identifiants, signalisation) ne doit jamais l'être.
  if (!CACHEABLE_HOSTS.includes(url.hostname)) return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreVary: true }).then((hit) => {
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
