'use strict';
/* QR-Code vom Befundbogen. Der Inhalt wird nur gelesen, der enthaltene Link nie geöffnet.
   entschluessle() kennt den festen Aufbau des InBody 570. Bei unbekanntem Aufbau lernt die App
   aus eigenen Messungen, an welchen Stellen die eingetragenen Werte stehen (lerne/lese). */
const QR = (() => {
  function nutzlast(text) { const m = String(text).match(/ibdata=([\s\S]*)$/i); let t = m ? m[1] : String(text); try { t = decodeURIComponent(t); } catch {} return t; }
  const teile = text => nutzlast(text).split('!');
  function art(text) {
    if (/inbody\.com\/ri\//i.test(text)) return 'erklaerung';
    return (nutzlast(text).match(/\d/g) || []).length >= 40 ? 'daten' : 'fremd';
  }
  // Fester Aufbau: Abschnitte mit "!" getrennt, darin Zahlen mit fester Länge ohne Komma.
  function entschluessle(text) {
    const t = teile(text), ia = t.findIndex(x => /^\d{8}[A-Z]20\d{12}\d{180}/.test(x)); if (ia < 0) return null;
    const A = t[ia], B = t.slice(ia+1).find(x => x.indexOf('PASS') >= 161), werte = {}, normen = {}; let p = 0, s = A, ok = true;
    const z = (l, d) => { const x = s.substr(p, l); p += l; if (!/^\d+$/.test(x)) { ok = false; return null; } return +x / 10**d; };
    const groesse = z(5,2); z(3,1); const sex = s[p++], zeit = csvDatum(s.substr(p,14)); p += 14;
    for (const [k,d] of [['icw',1],['ecw',1],['protein',1],['mineral',2],['bfm',1],['tbw',1],['slm',1],['lbm',1],['gewicht',1]]) { werte[k] = z(4,d); normen[k] = [z(4,d), z(4,d)]; }
    z(4,1); werte.smm = z(4,1); const sp = z(4,1); z(5,1); werte.bmi = z(4,1); werte.pbf = z(4,1);
    if (sp) normen.smm = [werte.smm/sp*90, werte.smm/sp*110].map(x => runde(x,1));
    for (const [k,d] of [['ra',2],['la',2],['ru',1],['rb',2],['lb',2]]) { werte['m_'+k] = z(4,d); z(4,1); werte['mp_'+k] = z(4,1); }
    werte.ecwr = z(4,3); werte.score = z(3,0);
    const rat = s.slice(p).match(/^(\d{4})([+-]?\d{4})([+-]?\d{4})$/); if (rat) { werte.zielg = rat[1]/10; werte.kfett = rat[3]/10; }
    if (!ok || Math.abs(werte.lbm + werte.bfm - werte.gewicht) > .3 || Math.abs(werte.icw + werte.ecw - werte.tbw) > .3 || Math.abs(werte.bfm/werte.gewicht*100 - werte.pbf) > .4) return null;
    if (B) { s = B; const start = B.indexOf('PASS') - 161; p = start; const b = {}, nb = {};
      for (const k of ['ra','la','ru','rb','lb']) { b['f_'+k] = z(4,1); b['fp_'+k] = z(5,1); }
      b.bmr = z(4,0); b.whr = z(4,2); nb.whr = [z(4,2), z(4,2)]; b.vfl = z(2,0); z(2,0); b.adi = z(3,0); b.bcm = z(4,1); nb.bcm = [z(4,1), z(4,1)]; b.au = z(4,1); b.amu = z(4,1); b.bmc = z(4,2);
      const km = B.slice(0, start).match(/^([+-]?\d{4})\d{5}$/); if (km) b.kmus = km[1]/10;
      if (ok) { Object.assign(werte, b); Object.assign(normen, nb); } }
    for (const k in werte) { const w = WM[k]; if (werte[k] == null || (werte[k] === 0 && w.min >= 0) || werte[k] < w.min || werte[k] > w.max) delete werte[k]; }
    const modell = t.slice(0, ia).join('').match(/^(\d{3})/)?.[1] || '';
    // Gespeichert wird der Code ohne Nutzer-ID und Seriennummer.
    const rein = 'IBData=' + [modell, ...t.slice(1).map(x => x === B ? B.slice(0, B.indexOf('PASS') + 4) : x)].join('!');
    return {werte, normen:normenSaeubern(normen), zeit, geraet:modell ? 'InBody ' + modell : '', profil:groesse >= 100 && groesse <= 230 ? {geschlecht:sex === 'M' ? 'm' : 'w', groesse, smmNormal:null} : null, rein};
  }
  // Alle Stellen, an denen der Wert v stehen könnte
  function stellen(seg, v) {
    const out = new Set(); if (!(v > 0)) return out;
    for (const sk of [1,10,100,1000]) {
      const n = Math.round(v * sk); if (Math.abs(n - v*sk) > 1e-6) continue; const s = String(n);
      for (let b = Math.max(2, s.length); b <= 6; b++) { const z = s.padStart(b,'0');
        seg.forEach((t,i) => { for (let o = t.indexOf(z); o >= 0; o = t.indexOf(z, o+1)) out.add(`${i}|${o}|${b}|${sk}`); }); }
    }
    seg.forEach((t,i) => { if (/^\d+(\.\d+)?$/.test(t) && +t === v) out.add(i + '|*'); });
    return out;
  }
  function wertAn(seg, key) {
    const [i,o,b,sk] = key.split('|'), t = seg[+i]; if (t == null) return null;
    if (o === '*') return /^\d+(\.\d+)?$/.test(t) ? +t : null;
    const s = t.substr(+o, +b); return s.length === +b && /^\d+$/.test(s) ? +s / +sk : null;
  }
  // Gelernt gilt eine Stelle erst, wenn sie bei mindestens zwei verschiedenen Werten stimmt.
  function lerne(messungen) {
    const mit = messungen.filter(m => m.qr && art(m.qr) === 'daten').map(m => ({seg:teile(m.qr), w:m.werte})), karte = {};
    for (const w of W) {
      const p = mit.filter(m => m.w[w.k] > 0); if (p.length < 2) continue;
      const treffer = new Map();
      for (const m of p) for (const s of stellen(m.seg, m.w[w.k])) { if (!treffer.has(s)) treffer.set(s, {n:0, werte:new Set()}); const x = treffer.get(s); x.n++; x.werte.add(m.w[w.k]); }
      const max = Math.max(0, ...[...treffer.values()].map(x => x.n));
      const gut = [...treffer].filter(([,x]) => x.n === max && x.werte.size >= 2 && x.n / p.length >= .7).map(([s]) => s);
      if (gut.length) karte[w.k] = gut;
    }
    return {karte, boegen:mit.length};
  }
  function lese(text, karte) {
    const seg = teile(text), werte = {};
    for (const k in karte) { const v = new Set(karte[k].map(s => wertAn(seg, s))); if (v.size !== 1) continue; const x = [...v][0], w = WM[k]; if (x != null && x >= w.min && x <= w.max) werte[k] = x; }
    return {werte, zeit:zeitpunkt(text)};
  }
  function zeitpunkt(text) {
    const t = nutzlast(text), heute = isoTag(new Date()), re = /(?=(20[0-4]\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))(\d{4})?)/g; let m, ohne = null;
    while ((m = re.exec(t))) { re.lastIndex++; const d = csvDatum(m[1] + (m[2] || '')) , nur = csvDatum(m[1]); if (!nur || nur.datum > heute || nur.datum < '2008') continue; if (d?.zeit) return d; ohne ??= nur; }
    return ohne;
  }

  /* ---------- Bild und Kamera ---------- */
  let bereit = null;
  function starten() { return bereit ??= ZXingWASM.prepareZXingModule({overrides:{locateFile:f => new URL('js/' + f, document.baseURI).href}, fireImmediately:true}); }
  async function zxing(daten) { try { await starten(); const r = await ZXingWASM.readBarcodes(daten, {formats:['QRCode'], tryHarder:true, maxNumberOfSymbols:4}); const l = r.filter(x => x.text).map(x => x.text); return l.find(x => art(x) === 'daten') || l[0] || null; } catch (e) { console.warn(e); return null; } }
  function ausBild(quelle, b, h, gruendlich) {
    const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently:true});
    for (const max of gruendlich ? [1400, 900, 2200, 600] : [900]) {
      const f = Math.min(1, max / Math.max(b,h)); c.width = Math.round(b*f); c.height = Math.round(h*f); x.drawImage(quelle, 0, 0, c.width, c.height);
      const r = jsQR(x.getImageData(0,0,c.width,c.height).data, c.width, c.height, {inversionAttempts:gruendlich ? 'attemptBoth' : 'dontInvert'}); if (r?.data) return r.data;
    }
    return null;
  }
  async function ausDatei(datei) { const url = URL.createObjectURL(datei); try { const i = new Image(); i.src = url; await i.decode(); const f = Math.min(1, 4000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently:true}); c.width = Math.round(i.naturalWidth*f); c.height = Math.round(i.naturalHeight*f); x.drawImage(i, 0, 0, c.width, c.height);
      return await zxing(x.getImageData(0,0,c.width,c.height)) || ausBild(i, i.naturalWidth, i.naturalHeight, true); } finally { URL.revokeObjectURL(url); } }
  let strom = null, lauf = 0;
  function stopp() { lauf++; strom?.getTracks().forEach(t => t.stop()); strom = null; }
  async function kamera(video) {
    stopp(); const ich = lauf;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('keine Kamera');
    const s = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}, width:{ideal:1920}, height:{ideal:1080}}, audio:false});
    if (ich !== lauf) { s.getTracks().forEach(t => t.stop()); return null; }
    strom = s; video.srcObject = s; await video.play();
    return new Promise(ok => { const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently:true});
      const runde = async () => { if (ich !== lauf) return ok(null);
        const vw = video.videoWidth, vh = video.videoHeight;
        if (vw) { const a = Math.min(vw, vh), z = Math.min(1100, a); c.width = c.height = z; x.drawImage(video, (vw-a)/2, (vh-a)/2, a, a, 0, 0, z, z);
          const d = x.getImageData(0,0,z,z), r = await zxing(d) || jsQR(d.data, z, z, {inversionAttempts:'dontInvert'})?.data; if (ich !== lauf) return ok(null); if (r) { stopp(); return ok(r); } }
        setTimeout(runde, 120); }; runde(); });
  }
  return {art, entschluessle, starten, lerne, lese, zeitpunkt, ausDatei, kamera, stopp, nutzlast};
})();
