/*
 * Service worker de Bataille des Champions.
 * - Coquille locale : mise en cache à l'installation, servie d'abord depuis le cache.
 * - Polices Google : mises en cache dès l'installation (au mieux), puis rafraîchies en arrière-plan.
 * - Tailwind CDN : mis en cache à la première visite contrôlée par ce service worker.
 * - PeerJS (duel en ligne) : mis en cache à la première utilisation.
 * Pour forcer une mise à jour chez tous les joueurs, incrémenter VERSION.
 */
const VERSION = 'v4.5';
const CACHE = `champions-${VERSION}`;
const CACHEABLE_HOSTS = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com'];
// Same address as the stylesheet link of index.html
const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Inter:wght@400;600;800&family=Caveat:wght@700&display=swap';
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
  'js/guide.js',
  'manifest.webmanifest',
  'icons/icon.svg'
];

// Fonts are a bonus: a failure here must not block the installation.
async function precacheFonts(cache) {
  try {
    const res = await fetch(FONTS_CSS);
    if (!res.ok) return;
    await cache.put(FONTS_CSS, res.clone());
    const css = await res.text();
    // Only the Latin subsets are needed for French
    const blocks = css.split('/* ').filter((b) => b.startsWith('latin */') || b.startsWith('latin-ext */'));
    const urls = new Set(blocks.flatMap((b) => Array.from(b.matchAll(/url\((https:[^)]+)\)/g), (m) => m[1])));
    await Promise.all(Array.from(urls, (u) => cache.add(u).catch(() => {})));
  } catch (e) { /* offline or blocked */ }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL).then(() => precacheFonts(cache)))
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

  // Ressources externes : seules les bibliothèques et polices sont mises en cache.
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
