/* Offline-Betrieb. Bei jedem Update VERSION erhöhen. */
const PRAEFIX = 'koerperwerk-', VERSION = PRAEFIX + '2.3.1';
const DATEIEN = ['./','index.html','style.css','manifest.webmanifest','js/werte.js','js/speicher.js','js/diagramme.js','js/jsqr.js','js/zxing.js','js/zxing_reader.wasm','js/qr.js','js/teilen.js','js/app.js',
  'fonts/barlow-latin-400-normal.woff2','fonts/barlow-latin-500-normal.woff2','fonts/barlow-latin-600-normal.woff2',
  'fonts/barlow-semi-condensed-latin-500-normal.woff2','fonts/barlow-semi-condensed-latin-600-normal.woff2',
  'icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
// Ist das automatische Aktualisieren aus, bricht die Installation ab und die alte Version bleibt.
// Tippt man in den Einstellungen auf „Jetzt aktualisieren“, gilt eine Freigabe für zehn Minuten.
function erlaubt() {
  return new Promise(ok => {
    const r = indexedDB.open('koerperwerk');
    r.onupgradeneeded = () => r.transaction.abort();
    r.onerror = () => ok(true);
    r.onsuccess = () => { const d = r.result; try { const g = d.transaction('werte').objectStore('werte').get('einstellungen');
      g.onsuccess = () => { const e = g.result; d.close(); ok(e?.autoUpdate !== false || Date.now() - (e.updateFrei || 0) < 6e5); }; g.onerror = () => { d.close(); ok(true); }; } catch { d.close(); ok(true); } };
  });
}
self.addEventListener('install', e => e.waitUntil(erlaubt().then(ja => { if (self.registration.active && !ja) throw new Error('Automatisches Aktualisieren ist aus'); return caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, {cache:'reload'})))); })));
// Nur eigene alte Zwischenspeicher löschen: andere Apps auf derselben Adresse bleiben unberührt.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PRAEFIX) && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'aktualisieren') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request, {ignoreSearch:true})) || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
