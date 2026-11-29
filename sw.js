/* Oathbound service worker: the game works offline once it has been opened.
 * Bump VERSION whenever game files change so players get the new build. */
const VERSION = 'oathbound-v3';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/anim.css',
  'js/map.js', 'js/engine.js', 'js/glyphs.js', 'js/vignettes.js', 'js/duel.js', 'js/joust.js', 'js/campaign.js',
  'js/story-act1.js', 'js/story-act2.js', 'js/events.js', 'js/ui.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  // network first for the game's own files (fresh updates), cache as fallback offline;
  // cache first for fonts, which never change.
  if (isFont) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res;
    })));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('index.html'))));
});
