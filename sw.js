/* Offline-Betrieb. Bei jedem Update VERSION erhöhen. */
const PRAEFIX = 'koerperwerk-', VERSION = PRAEFIX + '2.2.0';
const DATEIEN = ['./','index.html','style.css','manifest.webmanifest','js/werte.js','js/speicher.js','js/diagramme.js','js/jsqr.js','js/zxing.js','js/zxing_reader.wasm','js/qr.js','js/teilen.js','js/app.js',
  'fonts/barlow-latin-400-normal.woff2','fonts/barlow-latin-500-normal.woff2','fonts/barlow-latin-600-normal.woff2',
  'fonts/barlow-semi-condensed-latin-500-normal.woff2','fonts/barlow-semi-condensed-latin-600-normal.woff2',
  'icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, {cache:'reload'}))))));
// Nur eigene alte Zwischenspeicher löschen: andere Apps auf derselben Adresse bleiben unberührt.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PRAEFIX) && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'aktualisieren') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request, {ignoreSearch:true})) || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
