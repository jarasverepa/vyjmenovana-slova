// Vygenerováno nástrojem nastroje/sestav-data.mjs – needitovat ručně.
// Offline zásobník webové verze: při instalaci uloží všechny soubory hry, pak hra běží i bez internetu.
// Nová verze se stáhne na pozadí a projeví se při dalším spuštění. Data hráče (localStorage) se nemažou.
const CACHE = "ypsiland-1.6-7--82e70b72e7";
const FILES = [
 "./",
 "anim.js",
 "app.js",
 "data.js",
 "errorlog.js",
 "ikony/ikona-180.png",
 "ikony/ikona-192.png",
 "ikony/ikona-512.png",
 "ikony/ikona-maskable-512.png",
 "index.html",
 "logic.js",
 "manifest.webmanifest",
 "platforma.js",
 "sound.js",
 "sporty/bowling.js",
 "sporty/golf.js",
 "sporty/kulecnik.js",
 "sporty/lukostrelba.js",
 "sporty/sipky.js",
 "sporty/tenis.js",
 "sporty/volejbal.js",
 "style.css"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ypsiland-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: CACHE })
    .then((hit) => hit || fetch(e.request)));
});
