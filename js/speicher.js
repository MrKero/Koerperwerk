'use strict';
/* Speicherung nur in der Datenbank dieses Browsers. Kein Netzwerkzugriff. */
const DB = (() => {
  let db;
  const p = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function auf() {
    if (db) return db;
    const r = indexedDB.open('koerperwerk', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('messungen',{keyPath:'id'}); d.createObjectStore('fotos',{keyPath:'id'}); d.createObjectStore('werte'); };
    db = await p(r); db.onversionchange = () => { db.close(); db = null; };
    db.onclose = () => { db = null; };
    return db;
  }
  // Führt mehrere Schreibvorgänge ganz oder gar nicht aus.
  async function schreibe(lager, fn) {
    const d = await auf();
    return new Promise((ok, no) => {
      const t = d.transaction(lager, 'readwrite');
      t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error('Speichern abgebrochen'));
      fn(...[].concat(lager).map(l => t.objectStore(l)));
    });
  }
  const lese = async (l, k) => p((await auf()).transaction(l).objectStore(l).get(k));
  const alle = async l => p((await auf()).transaction(l).objectStore(l).getAll());
  return {schreibe, lese, alle};
})();

/* ---------- Sicherung ---------- */
const b64 = {
  aus: buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i+32768)); return btoa(s); },
  in: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
};
async function schluessel(passwort, salz, runden) {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(passwort.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt:salz, iterations:runden}, roh, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}
async function sicherungErstellen(inhalt, passwort) {
  const text = JSON.stringify(inhalt);
  if (!passwort) return text;
  const salz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), runden = 600000;
  const daten = await crypto.subtle.encrypt({name:'AES-GCM', iv}, await schluessel(passwort, salz, runden), new TextEncoder().encode(text));
  return JSON.stringify({app:'koerperwerk', verschluesselt:true, runden, salz:b64.aus(salz), iv:b64.aus(iv), daten:b64.aus(daten)});
}
async function sicherungEntschluesseln(o, passwort) {
  const runden = Math.min(Math.max(+o.runden || 0, 1), 5e6);
  const k = await schluessel(passwort, b64.in(o.salz), runden);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64.in(o.iv)}, k, b64.in(o.daten))));
}
// Übernimmt aus einer Sicherung nur bekannte, gültige Felder.
function messungSaeubern(m) {
  if (!m || typeof m !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(m.datum) || !csvDatum(m.datum)) return null;
  const werte = {}; for (const w of W) if (Number.isFinite(m.werte?.[w.k])) werte[w.k] = m.werte[w.k];
  if (!Object.keys(werte).length) return null;
  return {id: /^[\w-]{1,64}$/.test(m.id) ? m.id : neueId(), datum:m.datum, zeit:/^([01]\d|2[0-3]):[0-5]\d$/.test(m.zeit) ? m.zeit : '', werte,
    umstaende:(Array.isArray(m.umstaende) ? m.umstaende : []).filter(x => UMSTAENDE.includes(x)), notiz:String(m.notiz ?? '').slice(0,2000), geraet:String(m.geraet ?? '').slice(0,60), qr:typeof m.qr === 'string' ? m.qr.slice(0,6000) : '', normen:normenSaeubern(m.normen),
    fotos:(Array.isArray(m.fotos) ? m.fotos : []).filter(x => typeof x === 'string' && /^[\w-]{1,64}$/.test(x))};
}
function normenSaeubern(n) { const o = {}; if (n && typeof n === 'object') for (const w of W) { const x = n[w.k]; if (Array.isArray(x) && Number.isFinite(x[0]) && Number.isFinite(x[1]) && x[0] < x[1]) o[w.k] = [x[0], x[1]]; } return o; }
function neueId() { return Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), x => x.toString(36)).join(''); }

/* Bild verkleinern. Das Neuzeichnen entfernt auch Ort und Kameradaten. */
async function bildVerkleinern(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const f = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth*f); c.height = Math.round(img.naturalHeight*f);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .82));
    if (!blob) throw new Error('Bild nicht lesbar');
    return blob.arrayBuffer();
  } finally { URL.revokeObjectURL(url); }
}
