'use strict';
const VERSION = '2.3.1';
const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
const app = $('#app'), dlg = $('#dlg');
let M = [];                       // Messungen, älteste zuerst; full = Werte inkl. berechneter
let E = {profil:null, ziele:[], thema:'auto', abstand:6, sicherung:null, demo:false, aus:[], geraeteAus:[], geraet:'InBody 570', kacheln:['gewicht','smm','pbf'], diaAus:[], autoUpdate:true, updateFrei:0, version:''};
const E0 = structuredClone(E);
let Z = {tab:'dashboard', basis:'vorher', kachel:'pbf', seg:'M', zeitraum:'alles', von:'', bis:'', gruppe:'alle', filterAuf:false, vtab:false, mtab:'liste', va:null, vb:null, id:null, form:null};
const fotoUrls = new Set();

const I = {
  detail:'<path d="M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM7 12h10M9 12l.7 9M15 12l-.7 9M9 12c0 3 1 4 3 4s3-1 3-4"/>',
  verlauf:'<path d="M4 4v16h16M7.5 15l4-5 3.5 3L20 7"/>', neu:'<path d="M12 5v14M5 12h14"/>',
  dashboard:'<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h16v7H4z"/>',
  qr:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z"/>', teilen:'<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9h14v-9h-1"/>', vor:'<path d="m10 5 7 7-7 7"/>',
  messungen:'<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>', einstellungen:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  zurueck:'<path d="m14 5-7 7 7 7"/>', schloss:'<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
};
const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- Grundfunktionen ---------- */
let tt; function toast(t, knopf) {
  const el = $('#toast'); el.innerHTML = esc(t) + (knopf ? ` <button data-a="${knopf[1]}">${esc(knopf[0])}</button>` : ''); el.className = 'an';
  clearTimeout(tt); tt = setTimeout(() => el.className = '', 4500);
}
const sichereE = () => DB.schreibe('werte', l => l.put(E, 'einstellungen'));
function berechne() { NORMEN_AKT = {}; M.sort((a,b) => alsDatum(a) - alsDatum(b)); for (const m of M) { const r = ergaenze(m.werte, E.profil); m.full = r.v; m.ber = r.b; if (m.normen) for (const k in m.normen) NORMEN_AKT[k] = m.normen[k]; } }
const roh = m => { const {full, ber, ...r} = m; return r; };
function reihe(k, liste = M) { return liste.filter(m => m.full[k] != null).map(m => ({t:+alsDatum(m), v:m.full[k], m})); }
function dialog(html) {
  dlg.innerHTML = html; if (!dlg.open) dlg.showModal();
  return new Promise(ok => { dlg.onclose = () => ok(dlg.returnValue); dlg.returnValue = ''; });
}
async function frage(titel, text, knopf, gefahr = true) {
  return await dialog(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="knoepfe"><button class="k leise" data-a="dlgzu">Abbrechen</button><button class="k ${gefahr ? 'gefahr' : 'haupt'}" data-a="dlgja">${esc(knopf)}</button></div>`) === 'ja';
}
function dateiGeben(name, inhalt, typ) {
  const datei = new File([inhalt], name, {type:typ});
  const teilen = matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files:[datei]});
  if (teilen) return navigator.share({files:[datei]}).then(() => true, e => { if (e.name === 'AbortError') return false; laden(); return true; });
  function laden() { const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  laden(); return Promise.resolve(true);
}
function thema() { const r = document.documentElement; E.thema === 'auto' ? r.removeAttribute('data-thema') : r.dataset.thema = E.thema;
  $$('meta[name=theme-color]').forEach((m,i) => m.content = (E.thema === 'auto' ? i : E.thema === 'dunkel') ? '#12181c' : '#e8ecee'); }
const chips = (name, akt, opts) => `<div class="chips" role="group">${opts.map(([v,n]) => `<button data-a="setz" data-n="${name}" data-v="${v}" aria-pressed="${String(akt) === String(v)}">${n}</button>`).join('')}</div>`;
const FUSS = '<footer>mit <span aria-label="Herz">♥</span> gemacht von Kerem</footer>';

/* ---------- Ansichten ---------- */
// Leiste einmal bauen, danach nur die Markierung verschieben, damit sie weich gleitet.
const TABS = [['dashboard','Dashboard'],['detail','Detail'],['neu','Eintragen'],['verlauf','Verlauf'],['einstellungen','Einstellungen']];
function navZeigen() {
  const nav = $('#nav');
  if (!nav.children.length) nav.innerHTML = '<div class="marke">Körperwerk</div><div class="leiste"><i class="gleiter" aria-hidden="true"></i>' + TABS.map(([t,n]) => `<button data-a="${t === 'neu' ? 'neu' : 'tab'}" data-t="${t}">${icon(t)}<span>${n}</span></button>`).join('') + '</div>';
  const akt = Z.form && !Z.form.id ? 'neu' : Z.tab === 'liste' ? 'detail' : Z.tab;
  $$('button', nav).forEach((b,i) => { if (b.dataset.t === akt) { b.setAttribute('aria-current','page'); $('.leiste', nav).style.setProperty('--i', i); } else b.removeAttribute('aria-current'); });
}
// Auf der Leiste wischen: Die Markierung folgt dem Finger, beim Loslassen öffnet sich der Reiter.
let wisch = null, wischEnde = 0;
$('#nav').addEventListener('pointerdown', e => { const l = e.target.closest('.leiste'); if (l && e.pointerType !== 'mouse' && innerWidth < 980) wisch = {x:e.clientX, l, i:null}; });
addEventListener('pointermove', e => {
  if (!wisch || (wisch.i === null && Math.abs(e.clientX - wisch.x) < 12)) return;
  const r = wisch.l.getBoundingClientRect(), p = Math.min(Math.max((e.clientX - r.left - 5) / (r.width - 10) * 5 - .5, 0), 4);
  wisch.i = Math.round(p); wisch.l.classList.add('zieht'); wisch.l.style.setProperty('--i', p.toFixed(3));
});
const wischLos = e => { if (!wisch) return; const {l, i} = wisch; wisch = null; l.classList.remove('zieht'); if (i === null) return; wischEnde = Date.now(); if (e.type === 'pointerup') { const t = TABS[i][0]; Promise.resolve(t === 'neu' ? A.neu() : A.tab({t})).then(navZeigen); } else navZeigen(); };
addEventListener('pointerup', wischLos); addEventListener('pointercancel', wischLos);
// Bei offener Tastatur stört die Leiste, deshalb blendet sie sich auf dem Handy aus.
document.addEventListener('focusin', e => { if (matchMedia('(pointer:coarse)').matches && e.target.matches('input:not([type=checkbox]):not([type=file]):not([type=date]):not([type=time]),textarea')) document.documentElement.classList.add('tastatur'); });
document.addEventListener('focusout', () => document.documentElement.classList.remove('tastatur'));

function zeichne(oben = false) {
  fotoUrls.forEach(u => URL.revokeObjectURL(u)); fotoUrls.clear();
  const seite = Z.form ? vForm : {dashboard:vDashboard, detail:vDetail, verlauf:vVerlauf, liste:vMessungen, einstellungen:vEinstellungen}[Z.tab];
  const y = scrollY, fid = document.activeElement?.id, ly = $('.ausliste')?.scrollTop;
  navZeigen();
  app.innerHTML = (E.demo && !Z.form ? '<div class="demo"><span>Du siehst Beispieldaten.</span><button data-a="demoweg">Entfernen</button></div>' : '') + seite() + FUSS;
  Diagramm.starte(app); fotosLaden(); if (ly && $('.ausliste')) $('.ausliste').scrollTop = ly; if (!oben && fid) document.getElementById(fid)?.focus({preventScroll:true});
  scrollTo(0, oben ? 0 : y);
}

function profilFelder(p = {}) {
  return `<label class="feld"><span>Geschlecht, wie an der Waage eingegeben</span><select name="geschlecht"><option value="m" ${p.geschlecht !== 'w' ? 'selected' : ''}>Männlich</option><option value="w" ${p.geschlecht === 'w' ? 'selected' : ''}>Weiblich</option></select></label>
  <label class="feld"><span>Körpergröße</span><span class="mit"><input name="groesse" inputmode="decimal" autocomplete="off" required value="${p.groesse ? zahl(p.groesse, p.groesse % 1 ? 1 : 0) : ''}" placeholder="180"><i>cm</i></span></label>`;
}
function vDashboard() {
  if (!E.profil) return `<section class="willkommen"><h1>Deine Körperanalysen, nur bei dir</h1>
    <p>Trag die Werte von deinem InBody-Bogen ein und sieh, wie sich Muskeln und Fett entwickeln. Alles bleibt auf diesem Gerät.</p>
    <form data-f="profil" class="blatt" novalidate>${profilFelder()}<p class="klein">Größe und Geschlecht braucht die App für die Normbereiche.</p><button class="k haupt">Loslegen</button></form>
    <button class="k leise" data-a="qr">${icon('qr')}Lieber gleich den Bogen scannen</button><button class="k leise" data-a="demo">Erst mit Beispieldaten ansehen</button></section>`;
  if (!M.length) return `<section class="willkommen"><h1>Noch keine Messung</h1><p>Nimm deinen letzten Bogen zur Hand. Für den Anfang reichen Gewicht, Skelettmuskelmasse und Körperfett.</p>
    <button class="k haupt" data-a="qr">${icon('qr')}QR-Code vom Bogen scannen</button><button class="k leise" data-a="neu">Von Hand eintragen</button><button class="k leise" data-a="csv">CSV-Datei importieren</button><button class="k leise" data-a="demo">Mit Beispieldaten ansehen</button></section>`;
  const a = M.at(-1), b = M.length > 1 ? (Z.basis === 'beginn' ? M[0] : M.at(-2)) : null, v = a.full;
  const kn = x => ({gewicht:'Gewicht', smm:'Muskelmasse', pbf:'Körperfett', bfm:'Fettmasse', score:'Punkte', vfl:'Viszeralfett', bmr:'Grundumsatz', smi:'Muskelindex', lbm:'Fettfrei', tbw:'Wasser', whr:'Taille-Hüfte'}[x] || WM[x].n);
  const k = E.kacheln.includes(Z.kachel) ? Z.kachel : E.kacheln[0], w = WM[k], r = reihe(k);
  const kachel = x => `<button class="kachel" data-a="setz" data-n="kachel" data-v="${x}" aria-pressed="${k === x}"><span>${kn(x)}</span><strong>${v[x] != null ? zahl(v[x],WM[x].d) : '–'}<i>${WM[x].e}</i></strong>${status(x, a)}${diff(x,a,b)}</button>`;
  return `<header class="kopf"><div><h1>${datum(a)}</h1><p>${b ? satz(b, a) : 'Mit der nächsten Messung siehst du hier, was sich verändert hat.'}</p></div>
    ${M.length > 2 ? chips('basis', Z.basis, [['vorher','Seit letzter'],['beginn','Seit Beginn']]) : ''}</header>
  <div class="kacheln" role="group" aria-label="Wert für das Diagramm wählen">${E.kacheln.map(kachel).join('')}</div>
  <section class="blatt"><div class="titelzeile"><h2>${w.n}${w.e ? ' in ' + w.e : ''}</h2><button class="link" data-a="kachelwahl">Anpassen</button></div>${r.length > 1 ? Diagramm.linie({k, farbe:w.f, hoehe:230, reihen:[{punkte:r}], norm:norm(k,E.profil), ziel:E.ziele.find(z => z.k === k)?.ziel, label:`${w.n} im Verlauf, zuletzt ${mitEinheit(r.at(-1).v,k)}`}) : '<p class="klein">Das Diagramm erscheint ab zwei Messungen mit diesem Wert.</p>'}${r.length > 1 && norm(k,E.profil) ? '<p class="klein">Grau hinterlegt ist der Normbereich. Grüne Punkte sind günstig, rote liegen im ungünstigen Bereich.</p>' : ''}</section>
  <div class="aktionen"><button class="k haupt" data-a="qr">${icon('qr')}Befundbogen scannen</button><button class="k leise" data-a="teilen">${icon('teilen')}Teilen</button><button class="k leise" data-a="liste">${icon('messungen')}Alle Messungen</button></div>
  ${ziele()}${bestwerte()}${naechste()}`;
}
function status(k, m, bereich) {
  const b = bewertung(k, m.full[k], E.profil, m); if (!b) return '';
  return `<span class="status s-${b.ton}">${b.text}</span>${bereich ? `<small>${b.a > 0 && k !== 'vfl' ? zahl(b.a,b.d) + ' bis ' : 'bis '}${zahl(b.b,b.d)}</small>` : ''}`;
}
function skala(k, m) {
  const p = balkenPos(k, m.full[k], E.profil, m), b = bewertung(k, m.full[k], E.profil, m); if (p == null || !b) return '';
  const T = 9, f = x => (Math.min(x, T-.3) + .4) / (T + .4) * 100, eins = ['vfl','vfa'].includes(k);
  return `<span class="skala" aria-hidden="true"><span class="sbahn"><i style="width:${f(p)}%;background:var(--${TONFARBE[b.ton]})"></i>${eins ? '' : `<u style="left:${f(2)}%"></u>`}<u style="left:${f(4)}%"></u></span><span class="swort">${eins ? `<b style="left:${f(2)}%">Normal</b>` : `<b style="left:${f(.9)}%">Unter</b><b style="left:${f(3)}%">Normal</b>`}<b style="left:${f(6.4)}%">Über</b></span></span>`;
}
function satz(b, a) {
  const df = b.full.bfm != null && a.full.bfm != null ? runde(a.full.bfm - b.full.bfm, 1) : null, dm = b.full.smm != null && a.full.smm != null ? runde(a.full.smm - b.full.smm, 1) : null;
  const t = [];
  if (df) t.push(`${zahl(Math.abs(df),1)}\u00a0kg Fett ${df < 0 ? 'verloren' : 'zugenommen'}`);
  if (dm) t.push(`${zahl(Math.abs(dm),1)}\u00a0kg Muskeln ${dm > 0 ? 'aufgebaut' : 'verloren'}`);
  if (!t.length) { if (df === 0 || dm === 0) return `Seit ${datum(b)} unverändert.`; const g = a.full.gewicht - b.full.gewicht; return Number.isFinite(g) ? `Seit ${datum(b)}: Gewicht ${diffText(g,'gewicht')}.` : ''; }
  return `Seit ${datum(b)}: ${t.join(', ')}.`;
}
function diff(k, a, b) {
  if (!b || a.full[k] == null || b.full[k] == null) return '';
  const d = a.full[k] - b.full[k], f = fortschritt(k, b.full[k], a.full[k], E.profil);
  return `<span class="diff ${f === true ? 'gut' : ''}">${diffText(d, k, false)}${k === 'pbf' ? ' <abbr title="Prozentpunkte">PP</abbr>' : ''}${f === true ? '<b class="nurvor"> Fortschritt</b>' : ''}</span>`;
}
function pentaDaten(m, art) {
  const pre = art === 'M' ? 'm' : 'f', i = M.indexOf(m), b = M.slice(0, i).reverse().find(x => SEG.every(([s]) => x.full[pre+'p_'+s] != null));
  return {werte:Object.fromEntries(SEG.map(([s]) => [s, {kg:m.full[pre+'_'+s], p:m.full[pre+'p_'+s]}])), vorher:b ? Object.fromEntries(SEG.map(([s]) => [s, b.full[pre+'p_'+s]])) : null, b, farbe:art === 'M' ? 'muskel' : 'fett', zone:s => norm(pre+'p_'+s), muskel:art === 'M'};
}
function segmentTeil(m) {
  const art = Z.seg, pre = art === 'M' ? 'm' : 'f', d = pentaDaten(m, art), v = m.full, hatP = SEG.every(([s]) => d.werte[s].p != null), hat = SEG.some(([s]) => d.werte[s].p != null || d.werte[s].kg != null);
  const paar = (l, r, n) => { const x = v[pre+'_'+l], y = v[pre+'_'+r]; if (!x || !y) return ''; const q = Math.abs(x-y)/Math.min(x,y)*100; return `<li>${n}: ${q < 1 ? 'links und rechts praktisch gleich' : `${x > y ? 'links' : 'rechts'} ${zahl(q,1)} % mehr`}</li>`; };
  return `<div class="titelzeile"><h2>Segmentale Analyse</h2>${chips('seg', art, [['M','Magermasse'],['F','Fettmasse']])}</div>${Diagramm.pentagon(d)}
    ${hatP ? `<div class="legende"><span><i class="lwert" style="--f:var(--${d.farbe})"></i>diese Messung</span>${d.vorher ? `<span><i class="strich ge" style="--f:var(--ink)"></i>${datum(d.b,'kurz')}</span>` : ''}<span><i class="lzone"></i>Normbereich</span></div><p class="klein">Je weiter die Fläche in eine Ecke reicht, desto höher liegt der Körperteil im Vergleich zum Normalwert. Tippe auf eine Ecke für den Verlauf.</p>` : `<p class="klein">${hat ? 'Für die Fläche im Fünfeck braucht es bei allen fünf Körperteilen den Prozentwert vom Bogen.' : 'Trag die segmentalen Werte vom Bogen ein, dann füllt sich das Fünfeck.'}</p><button class="k leise" data-a="bearbeiten" data-id="${m.id}">Werte ergänzen</button>`}
    <div class="segkarten">${['ru','la','ra','lb','rb'].map(s => { const k = pre+'_'+s, i = M.indexOf(m); return v[k] == null ? '' : `<button data-a="segment" data-s="${s}"><span>${SEG.find(x => x[0] === s)[1]}</span><strong>${mitEinheit(v[k],k)}</strong>${diff(k, m, M[i-1])}</button>`; }).join('')}</div>
    <ul class="klein paare">${paar('la','ra','Arme')}${paar('lb','rb','Beine')}</ul>`;
}
// Reihenfolge wie im InBody-Bericht
const BERICHT = [['Muskel-Fett-Analyse',['gewicht','smm','bfm'],'typ'],['Adipositas-Analyse',['bmi','pbf','adi']],['Bauchfett-Analyse',['whr','vfl','vfa']],['Körperwasseranalyse',['tbw','icw','ecw','ecwr']],['Gesamtanalyse',['bmr'],'karte'],['Körperbalance',[],'balance'],
  ['Körperzusammensetzung',['protein','mineral','bmc','bcm','smi','lbm','slm','dlm']],['Weitere Werte',['ffmi','phase','au','amu','kcal']],['Empfehlung vom Bogen',['zielg','kfett','kmus'],'rat']];
function anzeige(k, m, b) {
  const v = m.full[k], w = WM[k];
  return `<button class="anzeige" data-a="info" data-k="${k}"><span class="aname">${w.n}${m.ber.has(k) ? '<small>von der App berechnet</small>' : ''}</span><span class="awert">${w.min < 0 ? diffText(v,k) : mitEinheit(v,k)}${w.min < 0 ? '' : diff(k,m,b)}</span><span class="astat">${status(k,m,true)}</span>${skala(k,m)}</button>`;
}
function ueberblickNorm(m) {
  const g = {}; for (const k of ['gewicht','smm','bfm','bmi','pbf','whr','vfl','vfa','tbw','ecw','icw','ecwr','protein','mineral','bmc','bcm']) { const b = bewertung(k, m.full[k], E.profil, m); if (b) (g[b.text === 'Normal' ? 'normal' : b.text + '-' + b.ton] ??= []).push(WM[k].n); }
  const z = [['Über-acht','Zu viel','acht'],['Unter-acht','Zu wenig','acht'],['Über-gut','Über normal, günstig','gut'],['Über-neutral','Über normal','neutral'],['Unter-neutral','Unter normal','neutral'],['normal','Im Normbereich','gut']].filter(x => g[x[0]]);
  return z.length ? `<section class="blatt"><h2>Auf einen Blick</h2><dl class="blick">${z.map(([a,t,c]) => `<div><dt><span class="status s-${c}">${t}</span></dt><dd>${g[a].join(', ')}</dd></div>`).join('')}</dl><p class="klein">${Object.keys(m.normen || {}).length ? 'Die Normbereiche stammen von deinem Bogen.' : 'Die Normbereiche sind aus Größe und Geschlecht berechnet. Scannst du den Bogen, nimmt die App die Bereiche von dort.'}</p></section>` : '';
}
function balance(m) {
  const v = m.full, d = (x, y) => Math.abs(x-y)/Math.min(x,y)*100, z = [], st = (n, x, a, b, t) => z.push(`<div class="balz"><span>${n}<small>${t}</small></span><span class="status s-${x < a ? 'gut' : x < b ? 'neutral' : 'acht'}">${x < a ? 'Ausgeglichen' : x < b ? 'Leicht unausgeglichen' : 'Unausgeglichen'}</span></div>`);
  if (v.m_la && v.m_ra) st('Oberkörper', d(v.m_la,v.m_ra), 6, 10, `Unterschied der Arme ${zahl(d(v.m_la,v.m_ra),1)} %`);
  if (v.m_lb && v.m_rb) st('Unterkörper', d(v.m_lb,v.m_rb), 3, 5, `Unterschied der Beine ${zahl(d(v.m_lb,v.m_rb),1)} %`);
  if (v.mp_la && v.mp_ra && v.mp_lb && v.mp_rb) { const a = (v.mp_la+v.mp_ra)/2, b = (v.mp_lb+v.mp_rb)/2; st('Ober- zu Unterkörper', Math.abs(a-b), 10, 20, `Arme ${zahl(a,0)} %, Beine ${zahl(b,0)} % vom Normalwert`); }
  return z.length ? z.join('') + '<p class="klein">Diese Einstufung rechnet die App selbst. Sie kann in Grenzfällen vom Bogen abweichen.</p>' : '';
}
function bericht(m, b, ab, bis) {
  const v = m.full, p = E.profil;
  return BERICHT.slice(ab, bis).map(([t, ks, extra]) => {
    let z = ks.filter(k => v[k] != null).map(k => anzeige(k, m, b)).join('');
    if (extra === 'typ') { const f = koerperform(v, p); if (f) z += `<div class="typ"><div class="titelzeile"><h3>${f.titel}</h3><button class="link" data-a="mfainfo">Erklärung</button></div><p>${f.text}</p></div>`; }
    if (extra === 'karte') { const a = koerpertyp(v.bmi, v.pbf, p), c = b && koerpertyp(b.full.bmi, b.full.pbf, p); if (a) z += `<div class="typ"><h3>Körpertyp: ${a.name}</h3>${Diagramm.typkarte(a, c)}<p class="klein">${c ? `Der helle Punkt ist die Messung vom ${datum(b,'kurz')}. ` : ''}Der Körpertyp folgt nur aus BMI und Körperfett.</p></div>`; }
    if (extra === 'balance') z = balance(m);
    if (extra === 'rat' && z) z += '<p class="klein">Die Waage rechnet das aus deinem Normalgewicht. Es ersetzt keine ärztliche Beratung.</p>';
    return z ? `<section class="blatt"><h2>${t}</h2><div class="anzeigen">${z}</div></section>` : '';
  }).join('');
}
function ziele() {
  const karte = z => {
    const w = WM[z.k], r = reihe(z.k); if (!r.length) return '';
    const jetzt = r.at(-1).v, weg = z.ziel - z.start, ab = z.ziel < z.start, da = ab ? jetzt <= z.ziel : jetzt >= z.ziel;
    const an = weg ? Math.min(Math.max((jetzt - z.start) / weg, 0), 1) : +da;
    let prog = '';
    if (!da) { const s = trend(r.filter(p => p.t > r.at(-1).t - 120*864e5)); const tage = s ? (z.ziel - jetzt) / s : -1;
      prog = s == null ? 'Eine Prognose gibt es ab drei Messungen.' : tage > 0 && tage < 1100 ? `Beim Tempo der letzten Monate etwa im ${_df.monat.format(new Date(r.at(-1).t + tage*864e5))}.` : 'Der Trend zeigt gerade nicht in Richtung Ziel.'; }
    return `<div class="zielk"><div class="titelzeile"><h3>${w.n}</h3><button class="link" data-a="zielweg" data-id="${z.id}" aria-label="Ziel ${esc(w.n)} löschen">Löschen</button></div>
      <div class="balken" role="img" aria-label="${Math.round(an*100)} Prozent geschafft"><i style="width:${an*100}%;--f:var(--${w.f})"></i></div>
      <div class="titelzeile zahlen"><span>${mitEinheit(z.start, z.k)}</span><b>${da ? 'Ziel erreicht' : 'jetzt ' + mitEinheit(jetzt, z.k)}</b><span>${mitEinheit(z.ziel, z.k)}</span></div>${prog ? `<p class="klein">${prog}</p>` : ''}</div>`;
  };
  return `<section class="blatt"><div class="titelzeile"><h2>Ziele</h2><button class="link" data-a="zielneu">Ziel setzen</button></div>${E.ziele.length ? `<div class="zielgitter">${E.ziele.map(karte).join('')}</div>` : '<p class="klein">Setz dir ein Ziel, etwa für Muskelmasse oder Körperfett. Die App zeigt dir den Fortschritt und eine Prognose.</p>'}</section>`;
}
function bestwerte() {
  if (M.length < 3) return '';
  const l = [['smm','max','Meiste Muskelmasse'],['pbf','min','Niedrigster Körperfettanteil'],['score','max','Höchste Punktzahl'],['ffmi','max','Höchster FFMI']].map(([k,a,n]) => {
    const r = reihe(k); if (r.length < 3) return ''; const b = r.reduce((x,y) => (a === 'max' ? y.v > x.v : y.v < x.v) ? y : x);
    return `<button class="zeile" data-a="detail" data-id="${b.m.id}"><span class="name">${n}<small>${datum(b.m)}${b.m === M.at(-1) ? ', aktuelle Messung' : ''}</small></span><span class="wert">${mitEinheit(b.v,k)}</span></button>`; }).join('');
  return l ? `<section class="blatt"><h2>Bestwerte</h2><div class="liste zwei">${l}</div></section>` : '';
}
function naechsterTermin() { const d = alsDatum(M.at(-1)); d.setDate(d.getDate() + E.abstand*7); return d; }
function naechste() {
  if (!E.abstand) return '';
  const d = naechsterTermin(), t = Math.round((new Date(isoTag(d)+'T12:00') - new Date(isoTag(new Date())+'T12:00')) / 864e5);
  return `<section class="blatt flach"><div><h2>Nächste Messung</h2><p>${t > 0 ? `${datum(d)}, in ${t} ${t === 1 ? 'Tag' : 'Tagen'}` : t === 0 ? 'Heute wäre es so weit' : `War für den ${datum(d)} geplant`}. Miss möglichst zur gleichen Tageszeit und unter gleichen Bedingungen.</p></div>${t > 0 ? '<button class="k leise" data-a="termin">In den Kalender</button>' : '<button class="k haupt" data-a="neu">Eintragen</button>'}</section>`;
}

const geraetVon = m => m.geraet || 'Ohne Angabe';
function imFilter() {
  let von = Z.von, bis = Z.bis;
  if (typeof Z.zeitraum === 'number') { const g = new Date(); g.setMonth(g.getMonth() - Z.zeitraum); von = isoTag(g); bis = ''; }
  return M.filter(m => (!von || m.datum >= von) && (!bis || m.datum <= bis) && !E.aus.includes(m.id) && !E.geraeteAus.includes(geraetVon(m)));
}
function vVerlauf() {
  const L = imFilter(), weg = M.length - L.length, geraete = [...new Set(M.map(geraetVon))];
  const kopf = `<header class="kopf"><h1>Verlauf</h1>${M.length > 1 ? chips('vtab', Z.vtab, [[false,'Diagramme'],[true,'Tabelle']]) : ''}</header>`;
  if (M.length < 2) return kopf + `<div class="leer"><p>Diagramme gibt es ab zwei Messungen. ${M.length ? 'Eine hast du schon.' : ''}</p><button class="k haupt" data-a="qr">${icon('qr')}Bogen scannen</button><button class="k leise" data-a="neu">Von Hand eintragen</button></div>`;
  const filter = `<div class="filter">${chips('zeitraum', Z.zeitraum, [['alles','Alles'],[3,'3 Monate'],[6,'6 Monate'],[12,'1 Jahr']])}
    <label class="wahl"><span class="nurvor">Welche Diagramme</span><select id="f-gruppe" data-c="gruppe">${Object.entries({alle:'Alle Körperwerte', seg:'Körperteile', bilanz:'Fett und Muskeln im Wechsel', extra:'Weitere Werte'}).map(([k,n]) => `<option value="${k}" ${Z.gruppe === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <details class="blatt filterblatt" data-filter ${Z.filterAuf ? 'open' : ''}><summary><h2>Filter</h2> <span class="klein">${L.length} von ${M.length} Messungen sichtbar</span></summary>
    <div class="zweifeld"><label class="feld"><span>Von</span><input type="date" id="f-von" data-c="von" value="${Z.zeitraum === 'eigen' ? Z.von : ''}"></label><label class="feld"><span>Bis</span><input type="date" id="f-bis" data-c="bis" value="${Z.zeitraum === 'eigen' ? Z.bis : ''}"></label></div>
    <fieldset><legend>Geräte</legend>${geraete.map((g,i) => `<label class="haken"><input type="checkbox" id="f-g${i}" data-c="geraetaus" data-g="${esc(g)}" ${E.geraeteAus.includes(g) ? '' : 'checked'}><span>${esc(g)}</span></label>`).join('')}</fieldset>
    <fieldset><legend>Einzelne Messungen</legend><div class="ausliste">${M.slice().reverse().map(m => `<label class="haken"><input type="checkbox" id="f-${m.id}" data-c="ausmess" data-id="${m.id}" ${E.aus.includes(m.id) ? '' : 'checked'}><span>${datum(m)}<small>${mitEinheit(m.full.gewicht,'gewicht')}</small></span></label>`).join('')}</div></fieldset>
    <button class="k leise" data-a="diawahl">Diagramme auswählen${E.diaAus.length ? `, ${E.diaAus.length} ausgeblendet` : ''}</button><p class="klein">Ausgeblendete Messungen bleiben gespeichert. Der Filter gilt nur für den Verlauf.</p>${weg ? '<button class="k leise" data-a="filterweg">Alle wieder einblenden</button>' : ''}</details>`;
  if (L.length < 2) return kopf + filter + '<div class="leer"><p>Mit diesem Filter bleiben weniger als zwei Messungen übrig. Wähle einen längeren Zeitraum oder blende Messungen wieder ein.</p></div>';
  let inhalt;
  if (Z.gruppe === 'bilanz') {
    const D = bilanz(L);
    if (!D.length) inhalt = '<div class="leer"><p>Dafür brauchen mindestens zwei Messungen Gewicht und Körperfett.</p></div>';
    else if (Z.vtab) inhalt = tabelle(['Zeitraum','Fett','Fettfreie Masse'], D.slice().reverse().map(d => [`${datum(new Date(d.von),'kurz')} bis ${datum(new Date(d.t),'kurz')}`, diffText(d.fett,'bfm'), diffText(d.frei,'lbm')]));
    else { const s = D.reduce((x,d) => [x[0]+d.fett, x[1]+d.frei], [0,0]);
      inhalt = `<section class="blatt breit"><h2>Veränderung von Messung zu Messung in kg</h2><p>Zusammen im Zeitraum: Fett ${diffText(s[0],'bfm')}, fettfreie Masse ${diffText(s[1],'lbm')}.</p><div class="legende"><span><i style="--f:var(--fett)"></i>Fett</span><span><i style="--f:var(--muskel)"></i>Fettfreie Masse</span></div>${Diagramm.balken({daten:D, label:'Veränderung von Fett und fettfreier Masse je Messabstand'})}<p class="klein">Fettfreie Masse enthält auch Wasser. Kurze Schwankungen von ein bis zwei Kilogramm sind meist Wasser, keine Muskeln.</p></section>`; }
  } else {
    const def = Z.gruppe === 'seg' ? SEGDIA : (Z.gruppe === 'extra' ? ['adi','au','amu','ffmi','lbm','slm','dlm','vfa','phase'] : VERLAUF.filter(k => !E.diaAus.includes(k))).map(k => [WM[k].n,[k]]);
    if (Z.vtab) { const ks = def.flatMap(d => d[1]).filter(k => reihe(k,L).length); inhalt = tabelle(['Datum', ...ks.map(k => WM[k].n + (WM[k].e ? ` (${WM[k].e})` : ''))], L.slice().reverse().map(m => [datum(m,'kurz'), ...ks.map(k => zahl(m.full[k], WM[k].d))])); }
    else { const k = def.map(([n, ks]) => [n, diaKarte(n, ks, L)]), leer = k.filter(x => !x[1]).map(x => x[0]);
      inhalt = (k.length > leer.length ? `<div class="diagitter">${k.map(x => x[1]).join('')}</div>` : '') + (leer.length ? `<p class="klein ohne">Noch keine zwei Messungen mit: ${leer.join(', ')}. Du kannst die Werte bei jeder Messung nachtragen.</p>` : ''); }
  }
  return kopf + filter + inhalt;
}
const SEGDIA = [['Arme, Muskeln',['m_la','m_ra']],['Beine, Muskeln',['m_lb','m_rb']],['Rumpf, Muskeln',['m_ru']],['Arme, Fett',['f_la','f_ra']],['Beine, Fett',['f_lb','f_rb']],['Rumpf, Fett',['f_ru']]];
function bilanz(L) { const P = L.filter(m => m.full.bfm != null && m.full.lbm != null); return P.slice(1).map((m,i) => ({von:+alsDatum(P[i]), t:+alsDatum(m), fett:m.full.bfm - P[i].full.bfm, frei:m.full.lbm - P[i].full.lbm})); }
function diaKarte(n, ks, L) {
  const w = WM[ks[0]], rs = ks.map(k => reihe(k, L)); if (rs.some(r => r.length < 2)) return '';
  const z = E.ziele.find(z => z.k === ks[0]), nb = ks.length === 1 ? norm(ks[0], E.profil) : null;
  const lr = ks.length > 1, r = rs[0], d = r.at(-1).v - r[0].v;
  return `<section class="blatt dk"><div class="titelzeile"><h2>${n}${w.e ? ` in ${w.e}` : ''}</h2><span class="wert">${lr ? '' : mitEinheit(r.at(-1).v, ks[0])}<span class="diff ${!lr && fortschritt(ks[0], r[0].v, r.at(-1).v, E.profil) ? 'gut' : ''}">${lr ? '' : diffText(d, ks[0], false)}</span></span></div>
    ${lr ? `<div class="legende"><span><i class="strich" style="--f:var(--${w.f})"></i>links</span><span><i class="strich ge" style="--f:var(--${w.f})"></i>rechts</span></div>` : ''}
    ${Diagramm.linie({k:ks[0], farbe:w.f, reihen:rs.map((p,i) => ({punkte:p, name:lr ? ['links','rechts'][i] : '', gestrichelt:i === 1})), ziel:z?.ziel, norm:nb, label:`${n}: ${mitEinheit(r[0].v,ks[0])} am ${datum(new Date(r[0].t))}, ${mitEinheit(r.at(-1).v,ks[0])} am ${datum(new Date(r.at(-1).t))}`})}</section>`;
}
const tabelle = (k, z) => `<div class="tab" tabindex="0" role="region" aria-label="Tabelle"><table><thead><tr>${k.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${z.map(r => `<tr>${r.map((x,i) => i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;

function vMessungen() {
  const kopf = `<header class="kopf"><h1>Alle Messungen</h1>${M.length > 1 ? chips('mtab', Z.mtab, [['liste','Liste'],['vergleich','Vergleich']]) : ''}</header>`;
  if (!M.length) return kopf + '<div class="leer"><p>Hier sammeln sich deine Messungen.</p><button class="k haupt" data-a="neu">Messung eintragen</button><button class="k leise" data-a="csv">CSV-Datei importieren</button></div>';
  if (Z.mtab === 'vergleich' && M.length > 1) {
    const a = M.find(m => m.id === Z.va) || M[0], b = M.find(m => m.id === Z.vb) || M.at(-1);
    const wahl = (n, x, t) => `<label class="feld"><span>${t}</span><select data-c="${n}">${M.slice().reverse().map(m => `<option value="${m.id}" ${m === x ? 'selected' : ''}>${datum(m,'kurz')}${m.zeit && M.some(x => x !== m && x.datum === m.datum) ? ' ' + m.zeit : ''}</option>`).join('')}</select></label>`;
    return kopf + `<section class="blatt"><div class="zweifeld">${wahl('va',a,'Von')}${wahl('vb',b,'Bis')}</div><p>${satz(a,b)}</p></section>` +
      Object.keys(GRUPPEN).map(g => { const ws = W.filter(w => w.g === g && a.full[w.k] != null && b.full[w.k] != null); return ws.length ? `<section class="blatt vgl"><h2>${GRUPPEN[g]}</h2><table><thead><tr><th scope="col"><span class="nurvor">Wert</span></th><th scope="col">Von</th><th scope="col">Bis</th><th scope="col">Differenz</th></tr></thead><tbody>${ws.map(w => `<tr><th scope="row">${w.n}${w.e ? ` <small>${w.e}</small>` : ''}</th><td>${zahl(a.full[w.k],w.d)}</td><td>${zahl(b.full[w.k],w.d)}</td><td>${diff(w.k,b,a)}</td></tr>`).join('')}</tbody></table></section>` : ''; }).join('');
  }
  let jahr = '', out = '';
  for (let i = M.length-1; i >= 0; i--) { const m = M[i], j = m.datum.slice(0,4); if (j !== jahr) { out += (jahr ? '</div></section>' : '') + `<section class="blatt"><h2>${j}</h2><div class="liste">`; jahr = j; }
    const v = m.full, teile = [['smm','Muskeln'],['bfm','Fett']].filter(([k]) => v[k] != null).map(([k,n]) => `${n} ${mitEinheit(v[k],k)}`).join(', ');
    out += `<button class="zeile" data-a="detail" data-id="${m.id}"><span class="name">${datum(m)}<small>${teile || 'Nur Gewicht'}${m.fotos?.length ? ', mit Foto' : ''}</small></span><span class="wert">${mitEinheit(v.gewicht,'gewicht')}${diff('gewicht', m, M[i-1])}</span></button>`; }
  return kopf + out + '</div></section>';
}
function vDetail() {
  if (!E.profil || !M.length) return vDashboard();
  let i = M.findIndex(m => m.id === Z.id); if (i < 0) { Z.id = null; i = M.length - 1; }
  const m = M[i], b = M[i-1], n = M[i+1], v = m.full;
  const pf = (z, ic, t) => `<button class="pfeil" ${z ? `data-a="blaettern" data-id="${z.id}"` : 'disabled'} aria-label="${t}">${icon(ic)}</button>`;
  return `<header class="kopf"><div><div class="blaetter">${pf(b,'zurueck','Vorige Messung')}<h1>${datum(m)}</h1>${pf(n,'vor','Nächste Messung')}</div><p>${[m.zeit && m.zeit + ' Uhr', m.geraet, ...(m.umstaende || [])].filter(Boolean).map(esc).join(', ')}</p></div>
    <div class="knoepfe"><button class="k leise" data-a="liste">Alle Messungen</button>${b ? '<button class="k leise" data-a="liste" data-v="vergleich">Vergleichen</button>' : ''}</div></header>
  ${m.notiz ? `<section class="blatt"><h2>Notiz</h2><p class="notiz">${esc(m.notiz)}</p></section>` : ''}
  ${v.score != null ? `<button class="blatt punkte" data-a="info" data-k="score"><span>InBody-Punkte</span>${diff('score',m,b)}<strong>${zahl(v.score,0)}</strong></button>` : ''}
  <div class="zweispalten"><div><section class="blatt">${segmentTeil(m)}</section>${ueberblickNorm(m)}${bericht(m, b, 0, 2)}</div><div>${bericht(m, b, 2)}</div></div>
  ${m.fotos?.length ? `<section class="blatt"><h2>Fotos</h2><div class="fotos">${m.fotos.map(f => `<button data-a="foto" data-id="${esc(f)}" aria-label="Foto vergrößern"><img data-foto="${esc(f)}" alt="Foto zur Messung"></button>`).join('')}</div></section>` : ''}
  <div class="knoepfe"><button class="k leise" data-a="bearbeiten" data-id="${m.id}">Messung bearbeiten</button><button class="k leise rot" data-a="loeschen" data-id="${m.id}">Löschen</button></div>`;
}
async function fotosLaden() { for (const img of $$('img[data-foto]', document)) { if (img.src) continue; const f = await DB.lese('fotos', img.dataset.foto).catch(() => null); if (f && img.isConnected) { const u = URL.createObjectURL(new Blob([f.daten], {type:'image/jpeg'})); fotoUrls.add(u); img.src = u; } else if (!f) img.alt = 'Foto fehlt'; } }

/* ---------- Formular ---------- */
const BLOECKE = [
  ['Muskel-Fett-Analyse', ['gewicht','smm','bfm','pbf'], true, 'Gewicht reicht zum Speichern. Fettmasse oder Körperfettanteil genügt, den anderen Wert rechnet die App aus.'],
  ['Körperzusammensetzung', ['icw','ecw','tbw','dlm','lbm','slm','protein','mineral','bmc','bcm']],
  ['Muskeln nach Körperteil', 'M'], ['Fett nach Körperteil', 'F'],
  ['Weitere Kennzahlen', ['score','bmi','ecwr','bmr','smi','vfl','vfa','whr','phase','adi','au','amu','kcal']],
  ['Empfehlung vom Bogen', ['zielg','kfett','kmus']],
];
function vForm() {
  const f = Z.form, t = M.filter(m => m.id !== f.id && (f.datum ? m.datum <= f.datum : true)).at(-1);
  const inp = (k, kurz) => { const w = WM[k], alt = t?.werte[k]; return `<label class="feld"><span>${kurz ?? w.n}</span><span class="mit"><input name="${k}" inputmode="${w.min < 0 ? 'text' : 'decimal'}" autocomplete="off" enterkeyhint="next" value="${esc(f.werte[k] ?? '')}" aria-describedby="h-${k}"><i>${w.e}</i></span><small id="h-${k}">${alt != null ? 'zuletzt ' + zahl(alt, w.d) : ''}</small></label>`; };
  const seg = p => `<div class="segform"><b></b><b>Masse</b><b>zum Normalwert</b>${SEG.map(([s,n]) => `<span>${n}</span>${inp(p+'_'+s, `<span class="nurvor">${n}, kg</span>`)}${inp(p+'p_'+s, `<span class="nurvor">${n}, %</span>`)}`).join('')}</div>`;
  return `<header class="kopf"><h1>${f.id ? 'Messung bearbeiten' : 'Messung eintragen'}</h1>${f.qr ? '' : `<button class="k leise" data-a="qr">${icon('qr')}${f.id ? 'QR-Code ergänzen' : 'QR-Code scannen'}</button>`}</header>${qrHinweis(f)}<form data-f="messung" class="formular" novalidate>
  <section class="blatt"><div class="zweifeld"><label class="feld"><span>Datum</span><input type="date" name="datum" required value="${f.datum}" max="${isoTag(new Date())}"></label><label class="feld"><span>Uhrzeit</span><input type="time" name="zeit" value="${f.zeit}"></label></div><label class="feld"><span>Gerät</span><input name="geraet" maxlength="60" autocomplete="off" list="geraete" value="${esc(f.geraet)}"><small>${f.fest ? 'Vom QR-Code übernommen.' : 'Nur für den Gerätefilter im Verlauf. Beim Scannen füllt es die App aus.'}</small></label><datalist id="geraete">${[...new Set([E.geraet, ...M.map(m => m.geraet)].filter(Boolean))].map(g => `<option value="${esc(g)}">`).join('')}</datalist></section>
  ${BLOECKE.map(([n, ks, auf, hilfe]) => { const li = ks === 'M' ? SEG.flatMap(([s]) => ['m_'+s,'mp_'+s]) : ks === 'F' ? SEG.flatMap(([s]) => ['f_'+s,'fp_'+s]) : ks; const nr = li.filter(k => f.werte[k]).length;
    return `<details class="blatt" ${auf || f.offen?.includes(n) || nr ? 'open' : ''} data-n="${n}"><summary><h2>${n}</h2></summary>${hilfe ? `<p class="klein">${hilfe}</p>` : ''}${typeof ks === 'string' ? seg(ks === 'M' ? 'm' : 'f') : `<div class="felder">${ks.map(k => inp(k)).join('')}</div>`}</details>`; }).join('')}
  <section class="blatt"><h2>Umstände und Notiz</h2><p class="klein">Essen, Trinken und Training verändern das Körperwasser und damit das Ergebnis.</p><div class="chips um">${UMSTAENDE.map(u => `<button type="button" data-a="umstand" data-v="${u}" aria-pressed="${f.umstaende.includes(u)}">${u}</button>`).join('')}</div>
    <label class="feld"><span>Notiz</span><textarea name="notiz" rows="3" maxlength="2000">${esc(f.notiz)}</textarea></label></section>
  <section class="blatt"><h2>Foto vom Bogen</h2><p class="klein">Bleibt auf dem Gerät. Ort und Kameradaten entfernt die App.</p><div class="fotos">${f.fotos.map(x => `<div><img data-foto="${esc(x)}" alt="Foto zur Messung"><button type="button" class="link" data-a="fotoweg" data-id="${esc(x)}">Entfernen</button></div>`).join('')}</div><label class="k leise datei">Foto hinzufügen<input type="file" accept="image/*" multiple data-c="foto"></label></section>
  <div id="hinweise" role="alert"></div>
  <div class="knoepfe fest" ${f.id || formGefuellt(f) ? '' : 'hidden'}><button type="button" class="k leise" data-a="formzu">Abbrechen</button><button class="k haupt">Messung speichern</button></div></form>`;
}
function qrHinweis(f) {
  if (!f.qr) return '';
  const n = f.gelesen?.length || 0;
  return `<section class="blatt"><h2>${n ? `${n} Werte aus dem QR-Code gelesen` : 'QR-Code gespeichert'}</h2><p>${f.fest ? 'Auch die Normbereiche vom Bogen sind übernommen. Schau kurz drüber und speichere.' : n ? 'Vergleiche sie kurz mit dem Bogen, bevor du speicherst. Fehlende Werte kannst du ergänzen.' : 'Der Aufbau dieses Codes ist der App neu. Trag die Werte einmal von Hand ein. Nach zwei solchen Bögen liest sie die nächsten voraussichtlich selbst.'}</p></section>`;
}
async function qrStart() {
  const inForm = !!Z.form; if (inForm) formMerken();
  dialog(`<h2>QR-Code scannen</h2><p id="qrtext" role="status">Halte die Kamera über den QR-Code auf deinem Befundbogen.</p><div class="sucher"><video playsinline muted aria-label="Kamerabild"></video></div><p class="klein">Der Code wird nur auf dem Gerät gelesen. Die App öffnet den Link darin nicht.</p><div class="knoepfe"><button class="k leise" data-a="dlgzu">Abbrechen</button><label class="k leise datei">Foto wählen<input type="file" accept="image/*" data-c="qrfoto"></label></div>`).then(() => QR.stopp());
  QR.starten().catch(() => {});
  try { const t = await QR.kamera($('#dlg video')); if (t) qrDa(t); }
  catch (e) { const el = $('#qrtext'); if (el) { el.textContent = e.name === 'NotAllowedError' ? 'Die Kamera ist nicht freigegeben. Erlaube sie in den Einstellungen oder wähle ein Foto vom Bogen.' : 'Die Kamera lässt sich nicht öffnen. Wähle stattdessen ein Foto vom Bogen.'; $('.sucher').hidden = true; } }
}
function qrDa(t) {
  const a = QR.art(t); dlg.close();
  if (a === 'erklaerung') return dialog('<h2>Das ist der andere QR-Code</h2><p>Dieser Code führt nur zu einer Erklärseite von InBody. Auf dem Bogen gibt es meist einen zweiten mit deinen Ergebnissen.</p><div class="knoepfe"><button class="k leise" data-a="dlgzu">Schließen</button><button class="k haupt" data-a="qr">Noch einmal scannen</button></div>');
  if (a === 'fremd') return dialog('<h2>Keine Messwerte im Code</h2><p>In diesem QR-Code stehen keine Messwerte. Vielleicht enthält er nur einen Link zu einem Server. Dann bleibt das Eintragen von Hand.</p><div class="knoepfe"><button class="k leise" data-a="dlgzu">Schließen</button><button class="k haupt" data-a="qr">Noch einmal scannen</button></div>');
  const fest = QR.entschluessle(t), code = fest?.rein || t, z = fest?.zeit;
  const da = M.find(m => m.qr === code); if (da && da.id !== Z.form?.id) { toast('Diesen Bogen hast du schon eingetragen'); if (!Z.form) A.detail({id:da.id}); return; }
  const gleich = !Z.form && !E.demo && z && M.find(m => m.datum === z.datum && m.zeit === z.zeit);
  if (!E.profil && fest?.profil) { E.profil = fest.profil; sichereE(); berechne(); }
  const neu = !Z.form; if (neu) formAuf(gleich || undefined);
  const f = Z.form, r = fest || QR.lese(t, QR.lerne(E.demo ? [] : M).karte);
  f.qr = code; f.gelesen = []; f.fest = !!fest; if (fest) { f.normen = fest.normen; f.profil = fest.profil; if (fest.geraet && !f.id) f.geraet = fest.geraet; }
  for (const k in r.werte) if (!f.werte[k]) { f.werte[k] = eingabe(r.werte[k], k); f.gelesen.push(k); }
  if (!f.id) { f.datum = r.zeit?.datum || (neu ? '' : f.datum); f.zeit = r.zeit?.zeit || (neu ? '' : f.zeit); }
  zeichne(true); entwurf();
}
const eingabe = (v, k) => zahl(v, Math.max(WM[k].d, (String(v).split('.')[1] || '').length)).replace(/\.(?=\d{3})/g,'');
function formAuf(m) {
  Z.form = m ? {id:m.id, datum:m.datum, zeit:m.zeit || '', werte:Object.fromEntries(Object.entries(m.werte).map(([k,v]) => [k, eingabe(v, k)])), notiz:m.notiz || '', geraet:m.geraet || '', qr:m.qr || '', normen:m.normen || {}, umstaende:[...(m.umstaende || [])], fotos:[...(m.fotos || [])], neu:[], weg:[]}
    : {datum:isoTag(new Date()), zeit:new Date().toTimeString().slice(0,5), werte:{}, notiz:'', geraet:M.at(-1)?.geraet || E.geraet, qr:'', normen:{}, umstaende:[], fotos:[], neu:[], weg:[]};
}
function formMerken() {
  const el = $('form[data-f=messung]'); if (!el || !Z.form) return; const f = Z.form;
  f.datum = el.datum.value; f.zeit = el.zeit.value; f.notiz = el.notiz.value; f.geraet = el.geraet.value; f.werte = {};
  for (const w of W) { const x = el.elements[w.k]?.value.trim(); if (x) f.werte[w.k] = x; }
  f.offen = $$('details[open]', el).map(d => d.dataset.n);
}
// Datum, Uhrzeit und Gerät sind vorausgefüllt und zählen nicht als Eingabe.
const formGefuellt = f => !!(Object.keys(f.werte || {}).length || f.notiz?.trim() || f.umstaende?.length || f.fotos?.length || f.qr);
function leisteZeigen() { const l = $('.fest'); if (!l || !Z.form) return; formMerken(); l.hidden = !Z.form.id && !formGefuellt(Z.form); }
let et; const entwurf = () => { clearTimeout(et); et = setTimeout(() => { if (Z.form && !Z.form.id) { formMerken(); DB.schreibe('werte', l => l.put(Z.form, 'entwurf')).catch(() => {}); } }, 400); };
const entwurfWeg = l => { clearTimeout(et); l.delete('entwurf'); };
async function formSpeichern(trotzdem) {
  formMerken(); const f = Z.form, werte = {}, fehler = [];
  $$('.falsch').forEach(e => { e.classList.remove('falsch'); e.removeAttribute('aria-invalid'); });
  for (const k in f.werte) { const v = leseZahl(f.werte[k]); if (v == null) continue; if (Number.isNaN(v) || (v < 0 && WM[k].min >= 0)) fehler.push([k, `${WM[k].n}: „${f.werte[k]}“ ist keine gültige Zahl.`]); else werte[k] = v; }
  if (!csvDatum(f.datum)) fehler.push(['datum','Wähle ein Datum.']);
  else if (f.datum > isoTag(new Date())) fehler.push(['datum','Das Datum liegt in der Zukunft.']);
  if (werte.gewicht == null && !fehler.some(x => x[0] === 'gewicht')) fehler.push(['gewicht','Trag mindestens das Gewicht ein.']);
  else if (werte.gewicht === 0) fehler.push(['gewicht','Das Gewicht kann nicht 0 sein.']);
  const zeige = (l, kopf, knopf) => { for (const [k] of l) { const e = $(`form [name="${k}"]`); if (e) { e.classList.add('falsch'); e.setAttribute('aria-invalid','true'); const d = e.closest('details'); if (d) d.open = true; } }
    $('#hinweise').innerHTML = `<section class="blatt hinweis"><h2>${kopf}</h2><ul>${l.map(x => `<li>${esc(x[1])}</li>`).join('')}</ul>${knopf}</section>`; $('#hinweise').scrollIntoView({block:'center'}); };
  if (fehler.length) { zeige(fehler, 'Das fehlt noch', ''); return; }
  if (!trotzdem) { const vor = E.demo ? null : M.filter(m => m.id !== f.id && m.datum <= f.datum).at(-1)?.werte, h = pruefe(werte, vor);
    const doppelt = !f.id && !E.demo && M.some(m => m.datum === f.datum && m.zeit === f.zeit); if (doppelt) h.push(['datum','Für diesen Zeitpunkt gibt es schon eine Messung.']);
    if (h.length) { zeige(h, 'Bitte kurz prüfen', '<button type="button" class="k leise" data-a="trotzdem">Stimmt so, speichern</button>'); return; } }
  const neu = {id:f.id || neueId(), datum:f.datum, zeit:f.zeit, werte, umstaende:f.umstaende, notiz:f.notiz.trim(), geraet:(f.geraet || '').trim(), qr:f.qr || '', normen:f.normen || {}, fotos:f.fotos};
  const demo = E.demo && !f.id;
  try {
    await DB.schreibe(['messungen','fotos','werte'], (ms, fs, we) => { if (demo) { ms.clear(); E.demo = false; E.aus = []; E.geraeteAus = []; E.ziele = []; if (!E.profil || E.profil.demo) E.profil = f.profil || null; we.put(E,'einstellungen'); } ms.put(neu); f.weg.forEach(x => fs.delete(x)); if (!f.id) entwurfWeg(we); });
  } catch (e) { toast('Speichern hat nicht geklappt. Ist genug Speicherplatz frei?'); return; }
  M = (demo ? [] : M.filter(m => m.id !== neu.id)).concat(neu); berechne(); Z.form = null;
  if (f.id) { Z.id = neu.id; Z.tab = 'detail'; } else { Z.tab = 'dashboard'; Z.id = null; Z.basis = 'vorher'; }
  zeichne(true); toast(demo ? 'Messung gespeichert, Beispieldaten entfernt' : 'Messung gespeichert');
  navigator.storage?.persist?.();
}

/* ---------- Mehr ---------- */
function vEinstellungen() {
  const p = E.profil, s = E.sicherung, tage = s ? Math.floor((Date.now() - s) / 864e5) : null;
  return `<header class="kopf"><h1>Einstellungen</h1></header><div class="einst">
  <section class="blatt schutz voll"><h2>${icon('schloss')}Deine Daten bleiben hier</h2><p>Messungen, Fotos und Notizen liegen nur im Speicher dieses Geräts. Es gibt kein Konto und keine Statistik. Verbindungen zu fremden Servern sind in der App technisch gesperrt.</p><p class="klein" id="speicher"></p></section>
  <details class="blatt voll" data-werte ${Z.werteAuf ? 'open' : ''}><summary><h2>Was die Werte bedeuten</h2></summary><div class="lexikon">${W.filter(w => !w.g.startsWith('seg')).map(w => `<details class="lex"><summary>${w.n}</summary><p>${w.info}</p></details>`).join('')}</div><p class="klein">Körperanalysen sind Schätzungen aus einer Strommessung und ersetzen keinen ärztlichen Rat. Aussagekräftig ist vor allem der Trend über mehrere Messungen.</p></details>
  <section class="blatt"><h2>Profil</h2><form data-f="profil" novalidate>${profilFelder(p || {})}<label class="feld"><span>Normalwert Skelettmuskelmasse, freiwillig</span><span class="mit"><input name="smmNormal" inputmode="decimal" autocomplete="off" value="${p?.smmNormal ? zahl(p.smmNormal,1) : ''}" placeholder="${p ? zahl(normal({...p,smmNormal:null})?.smm,1) + ' geschätzt' : ''}"><i>kg</i></span><small>Skelettmuskelmasse geteilt durch den Prozentwert am Balkenende auf dem Bogen, mal 100.</small></label><div class="knoepfe"><button class="k haupt">Profil speichern</button></div></form></section>
  <section class="blatt"><h2>Erinnerung und Aussehen</h2><label class="feld"><span>Abstand zwischen Messungen</span><select data-c="abstand">${[[2,'2 Wochen'],[4,'4 Wochen'],[6,'6 Wochen'],[8,'8 Wochen'],[12,'12 Wochen'],[0,'Keine Erinnerung']].map(([v,n]) => `<option value="${v}" ${E.abstand === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label><div class="feld"><span>Darstellung</span>${chips('thema', E.thema, [['auto','Automatisch'],['hell','Hell'],['dunkel','Dunkel']])}</div></section>
  <section class="blatt voll"><h2>Aktualisieren</h2><label class="schalter"><span>Automatisch aktualisieren<small>Neue Versionen installieren sich von selbst, aber nie während du etwas einträgst.</small></span><input type="checkbox" role="switch" data-c="autoupdate" ${E.autoUpdate ? 'checked' : ''}></label>
    <div class="quer updzeile"><div><p>Installiert ist Version ${VERSION}.</p><p class="klein" id="updstand" role="status">${esc(U.text)}</p></div><button class="k ${U.neu ? 'haupt' : 'leise'}" id="updknopf" data-a="${U.neu ? 'updholen' : 'updpruefen'}" ${U.laeuft ? 'disabled' : ''}>${U.neu ? 'Jetzt aktualisieren' : 'Nach Update suchen'}</button></div></section>
  <section class="blatt"><h2>Tabellen</h2><p>CSV-Dateien kannst du in Excel oder Numbers öffnen. Der Import erkennt deutsche und englische Spaltennamen und zeigt dir vorher, was er übernimmt.</p><div class="knoepfe"><button class="k leise" data-a="csv">CSV importieren</button><button class="k leise" data-a="csvex" ${M.length ? '' : 'disabled'}>CSV exportieren</button></div></section>
  <section class="blatt"><h2>Sicherung</h2><p>${!s ? 'Du hast noch keine Sicherung.' : tage === 0 ? 'Letzte Sicherung: heute.' : `Letzte Sicherung: vor ${tage} ${tage === 1 ? 'Tag' : 'Tagen'}.`} Löschst du die App oder die Browserdaten, sind deine Messungen ohne Sicherung weg.</p><div class="knoepfe"><button class="k haupt" data-a="sichern">Sicherung erstellen</button><label class="k leise datei">Wiederherstellen<input type="file" accept=".json,.kwerk,application/json" data-c="restore"></label></div></section>
  <section class="blatt voll quer"><div><h2>Alles löschen</h2><p>Entfernt alle Messungen, Fotos und Einstellungen von diesem Gerät.</p></div><button class="k leise rot" data-a="alles">Alle Daten löschen</button></section></div>`;
}
async function speicherInfo() { const el = $('#speicher'); if (!el) return; const [fest, sch] = await Promise.all([navigator.storage?.persisted?.().catch(() => false), navigator.storage?.estimate?.().catch(() => null)]); if (el.isConnected) el.textContent = `${M.length} ${M.length === 1 ? 'Messung' : 'Messungen'}` + (fest ? '. Der Browser schützt den Speicher vor automatischem Aufräumen.' : '. Leg die App auf den Home-Bildschirm, damit der Browser den Speicher nicht aufräumt.'); }

/* ---------- Aktualisieren ---------- */
// Geprüft wird nur die eigene App-Adresse. Messwerte werden dabei nie übertragen.
const U = {text:'', neu:'', laeuft:false, reg:null, bereit:false, zuletzt:0};
function updateZeigen(o) { Object.assign(U, o); const t = $('#updstand'), k = $('#updknopf'); if (!t) return; t.textContent = U.text; k.disabled = U.laeuft; k.textContent = U.neu ? 'Jetzt aktualisieren' : 'Nach Update suchen'; k.dataset.a = U.neu ? 'updholen' : 'updpruefen'; k.classList.toggle('haupt', !!U.neu); k.classList.toggle('leise', !U.neu); }
const neuer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function updatePruefen(still) {
  if (U.laeuft) return; if (!U.reg) return updateZeigen({text:'Aktualisieren geht nur, wenn die App über ihre Internetadresse geöffnet ist.'});
  updateZeigen({laeuft:true, text:'Suche läuft …'}); U.zuletzt = Date.now();
  try {
    const r = await fetch('sw.js', {cache:'no-store'}); if (!r.ok) throw new Error(r.status);
    const v = (await r.text()).match(/PRAEFIX \+ '(\d+\.\d+\.\d+)'/)?.[1]; if (!v) throw new Error('Version fehlt');
    if (!neuer(v, VERSION)) return updateZeigen({laeuft:false, neu:'', text:'Du hast die neueste Version.'});
    updateZeigen({laeuft:false, neu:v, text:`Version ${v} ist verfügbar.`});
    if (E.autoUpdate) await updateHolen();
  } catch (e) { updateZeigen({laeuft:false, text:still ? '' : 'Die Suche hat nicht geklappt. Bist du mit dem Internet verbunden?'}); }
}
async function updateHolen() {
  updateZeigen({laeuft:true, text:'Neue Version wird geladen …'});
  try { E.updateFrei = Date.now(); await sichereE(); await U.reg.update(); if (U.reg.waiting) return workerBereit(U.reg.waiting); if (!U.reg.installing) throw new Error('nichts zu installieren'); }
  catch (e) { updateZeigen({laeuft:false, text:'Das Laden hat nicht geklappt. Versuch es in ein paar Minuten noch einmal.'}); }
}
function workerBereit(w) { if (navigator.serviceWorker.controller) w.postMessage('aktualisieren'); }
// Neu geladen wird erst, wenn kein Formular und kein Fenster offen ist.
function neuLaden() {
  if (!U.bereit) return;
  if (Z.form || dlg.open || document.activeElement?.matches('input:not([type=checkbox]),textarea,select')) return setTimeout(neuLaden, 1500);
  U.bereit = false; try { sessionStorage.setItem('kw-reiter', Z.tab); } catch {} location.reload();
}
async function updateStarten() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const sw = navigator.serviceWorker; let hatte = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (hatte) { U.bereit = true; neuLaden(); } hatte = true; });
  U.reg = (await sw.getRegistration()) || await sw.register('sw.js', {updateViaCache:'none'}); if (!U.reg) return;
  const beobachte = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && (E.autoUpdate || Date.now() - E.updateFrei < 6e5)) workerBereit(w); if (w.state === 'redundant' && U.laeuft) updateZeigen({laeuft:false, text:'Das Laden hat nicht geklappt. Versuch es in ein paar Minuten noch einmal.'}); });
  U.reg.addEventListener('updatefound', () => beobachte(U.reg.installing)); beobachte(U.reg.installing);
  if (!E.autoUpdate) return;
  if (U.reg.waiting) return workerBereit(U.reg.waiting);
  if (hatte && navigator.onLine) updatePruefen(true);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine && E.autoUpdate && U.reg && Date.now() - U.zuletzt > 36e5) updatePruefen(true); });

/* ---------- Dialoge ---------- */
function infoDialog(k) {
  const w = WM[k], r = reihe(k), n = norm(k, E.profil);
  dialog(`<h2>${w.n}</h2><p>${w.info}</p>${n ? `<p class="klein">Normbereich: ${n[0] ? zahl(n[0],w.d) + ' bis ' : 'bis '}${mitEinheit(n[1],k)}${k === 'smm' && !E.profil?.smmNormal && !NORMEN_AKT.smm ? ' (geschätzt)' : ''}. Im Diagramm grau hinterlegt.</p>` : ''}
    ${r.length > 1 ? Diagramm.linie({k, farbe:w.f, reihen:[{punkte:r}], norm:n, ziel:E.ziele.find(z => z.k === k)?.ziel, label:w.n + ' im Verlauf'}) : ''}<div class="knoepfe"><button class="k haupt" data-a="dlgzu">Schließen</button></div>`); Diagramm.starte(document);
}
function segDialog(s) {
  const n = SEG.find(x => x[0] === s)[1], pre = Z.seg === 'M' ? 'm' : 'f', k = pre+'_'+s, kp = pre+'p_'+s, a = (M.find(m => m.id === Z.id) || M.at(-1)).full;
  const teil = (k) => { const r = reihe(k); return r.length > 1 ? Diagramm.linie({k, farbe:WM[k].f, reihen:[{punkte:r}], norm:norm(k,E.profil), label:WM[k].n}) : ''; };
  dialog(`<h2>${n}, ${Z.seg === 'M' ? 'Muskeln' : 'Fett'}</h2>${a[k] != null ? `<h3>Masse: ${mitEinheit(a[k],k)}</h3>${teil(k)}` : ''}${a[kp] != null ? `<h3>Zum Normalwert: ${mitEinheit(a[kp],kp)}</h3>${teil(kp)}` : ''}${a[k] == null && a[kp] == null ? '<p>Für diesen Körperteil ist nichts eingetragen.</p>' : ''}<div class="knoepfe"><button class="k haupt" data-a="dlgzu">Schließen</button></div>`); Diagramm.starte(document);
}
function zielDialog() {
  const ks = ['gewicht','smm','bfm','pbf','score','lbm','ffmi','smi','vfl'].filter(k => reihe(k).length);
  if (!ks.length) return toast('Trag zuerst eine Messung ein');
  const o = k => mitEinheit(reihe(k).at(-1).v, k);
  dialog(`<h2>Ziel setzen</h2><form data-f="ziel" novalidate><label class="feld"><span>Wert</span><select name="k">${ks.map(k => `<option value="${k}" ${k === 'smm' ? 'selected' : ''}>${WM[k].n}, jetzt ${o(k)}</option>`).join('')}</select></label><label class="feld"><span>Zielwert</span><input name="ziel" inputmode="decimal" autocomplete="off"></label><p class="klein" id="zielhinweis" role="alert"></p><div class="knoepfe"><button type="button" class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt">Ziel speichern</button></div></form>`);
}
function sichernDialog() {
  dialog(`<h2>Sicherung erstellen</h2><p>Mit Passwort wird die Datei verschlüsselt. Dann kann sie auch in iCloud liegen, ohne dass jemand mitliest.</p><form data-f="sichern" novalidate><label class="feld"><span>Passwort, freiwillig</span><input type="password" name="pw" autocomplete="new-password"></label><label class="feld"><span>Passwort wiederholen</span><input type="password" name="pw2" autocomplete="new-password"></label><p class="klein" id="pwh" role="alert">Vergisst du das Passwort, lässt sich die Datei nicht mehr öffnen.</p><div class="knoepfe"><button type="button" class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt">Weiter</button></div></form>`);
}
let fertig = null;
async function sicherungBauen(pw) {
  const fotos = (await DB.alle('fotos')).map(f => ({id:f.id, daten:b64.aus(f.daten)}));
  const text = await sicherungErstellen({app:'koerperwerk', format:1, erstellt:new Date().toISOString(), messungen:M.map(roh), fotos, einstellungen:{profil:E.profil, ziele:E.ziele, thema:E.thema, abstand:E.abstand, geraet:E.geraet, kacheln:E.kacheln, diaAus:E.diaAus}}, pw);
  fertig = {name:`Koerperwerk-Sicherung-${isoTag(new Date())}.json`, text};
  $('#dlg').innerHTML = `<h2>Sicherung ist fertig</h2><p>${pw ? 'Die Datei ist verschlüsselt.' : 'Die Datei ist nicht verschlüsselt. Bewahre sie an einem Ort auf, dem du vertraust.'}</p><div class="knoepfe"><button class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt" data-a="sicherndatei">Datei sichern</button></div>`;
}
async function wiederherstellen(datei) {
  let o; try { o = JSON.parse(await datei.text()); } catch { return toast('Das ist keine Körperwerk-Sicherung'); }
  if (o?.app !== 'koerperwerk') return toast('Das ist keine Körperwerk-Sicherung');
  if (o.verschluesselt) {
    dialog(`<h2>Sicherung öffnen</h2><form data-f="oeffnen" novalidate><label class="feld"><span>Passwort</span><input type="password" name="pw" autocomplete="off"></label><p class="klein" id="pwh" role="alert"></p><div class="knoepfe"><button type="button" class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt">Öffnen</button></div></form>`);
    $('#dlg form').geheim = o; return;
  }
  uebernehmen(o);
}
async function uebernehmen(o) {
  const ms = (Array.isArray(o.messungen) ? o.messungen : []).map(messungSaeubern).filter(Boolean), kennt = new Set(M.map(m => m.id));
  if (!ms.length && !o.einstellungen) return toast('In der Datei sind keine Messungen');
  if (!await frage('Sicherung übernehmen?', `Die Datei enthält ${ms.length} ${ms.length === 1 ? 'Messung' : 'Messungen'}. Vorhandene bleiben erhalten, gleiche werden durch den Stand der Datei ersetzt.`, 'Übernehmen', false)) return;
  const fs = []; for (const f of Array.isArray(o.fotos) ? o.fotos : []) try { if (/^[\w-]{1,64}$/.test(f.id)) fs.push({id:f.id, daten:b64.in(f.daten).buffer}); } catch {}
  const war = E.demo, e = o.einstellungen || {}, neuE = {...E, demo:false};
  const gr = +e.profil?.groesse; if (gr >= 100 && gr <= 230) neuE.profil = {geschlecht:e.profil.geschlecht === 'w' ? 'w' : 'm', groesse:gr, smmNormal:+e.profil.smmNormal > 5 ? +e.profil.smmNormal : null};
  const zi = (Array.isArray(e.ziele) ? e.ziele : []).filter(z => WM[z?.k] && Number.isFinite(z.ziel) && Number.isFinite(z.start)).map(z => ({id:neueId(), k:z.k, ziel:z.ziel, start:z.start}));
  const alt = war ? [] : E.ziele; neuE.ziele = alt.concat(zi.filter(z => !alt.some(a => a.k === z.k)));
  if (['auto','hell','dunkel'].includes(e.thema)) neuE.thema = e.thema; if ([0,2,4,6,8,12].includes(e.abstand)) neuE.abstand = e.abstand; if (typeof e.geraet === 'string') neuE.geraet = e.geraet.slice(0,60);
  if (Array.isArray(e.kacheln) && e.kacheln.length === 3 && e.kacheln.every(k => WM[k])) neuE.kacheln = e.kacheln; if (Array.isArray(e.diaAus)) neuE.diaAus = e.diaAus.filter(k => WM[k]);
  try { await DB.schreibe(['messungen','fotos','werte'], (a,b,c) => { if (war) a.clear(); ms.forEach(m => a.put(m)); fs.forEach(f => b.put(f)); c.put(neuE,'einstellungen'); }); } catch { return toast('Wiederherstellen hat nicht geklappt. Ist genug Speicherplatz frei?'); }
  E = neuE; M = (await DB.alle('messungen')); berechne(); thema(); Z.tab = 'dashboard'; zeichne(true); toast(`${ms.length} ${ms.length === 1 ? 'Messung' : 'Messungen'} übernommen`);
}

/* ---------- Teilen ---------- */
let bilder = null;
function teilbar() {
  const m = M.at(-1), l = [], f = koerperform(m.full, E.profil), dia = (k, L) => { const r = reihe(k, L); return r.length > 1 ? Diagramm.linie({k, farbe:WM[k].f, hoehe:190, reihen:[{punkte:r}], norm:norm(k,E.profil), label:WM[k].n}) : ''; };
  const b = M.at(-2), kd = k => b && b.full[k] != null ? diffText(m.full[k]-b.full[k], k, false) + ' seit letzter' : '';
  l.push({id:'kacheln', titel:'Gewicht, Muskeln, Körperfett', html:() => Diagramm.kacheln([['gewicht','Gewicht'],['smm','Muskelmasse'],['pbf','Körperfett']].filter(([k]) => m.full[k] != null).map(([k,n]) => ({n, w:mitEinheit(m.full[k],k), d:kd(k)})))});
  for (const [a,n] of [['M','Segmentale Analyse, Magermasse'],['F','Segmentale Analyse, Fettmasse']]) { const d = pentaDaten(m,a); if (SEG.every(([s]) => d.werte[s].p != null)) l.push({id:'seg'+a, titel:n, html:() => Diagramm.pentagon(d)}); }
  const typ = koerpertyp(m.full.bmi, m.full.pbf, E.profil); if (typ) l.push({id:'typ', titel:'Körpertyp: ' + typ.name, html:() => Diagramm.typkarte(typ, b && koerpertyp(b.full.bmi, b.full.pbf, E.profil))});
  if (f) { const weit = Math.max(6, Math.ceil(Math.max(...f.zeilen.map(z => z.pos)))); l.push({id:'mfa', titel:'Muskel-Fett-Bild', html:() => Diagramm.mfa(f, {gewicht:['Gewicht','ink'], smm:['Muskeln','muskel'], bfm:['Fett','fett'], profil:E.profil}, weit)}); }
  const L = imFilter();
  for (const k of [...new Set(['pbf', ...VERLAUF, 'ffmi','lbm'])]) if (reihe(k, L).length > 1) l.push({id:k, titel:WM[k].n + (WM[k].e ? ` in ${WM[k].e}` : ''), rechts:mitEinheit(reihe(k,L).at(-1).v, k), html:() => dia(k, L)});
  const D = bilanz(L); if (D.length) l.push({id:'bilanz', titel:'Fett (gelb) und fettfreie Masse (blau) in kg', html:() => Diagramm.balken({daten:D, label:''})});
  return l;
}
function teilenDialog() {
  bilder = null; const vor = Z.teilwahl || ['kacheln','pbf','segM'];
  dialog(`<h2>Ergebnisse als Bild teilen</h2><form data-f="teilen" novalidate><fieldset><legend>Was soll aufs Bild?</legend><div class="teilliste">${teilbar().map(t => `<label class="haken"><input type="checkbox" name="t" value="${t.id}" ${vor.includes(t.id) ? 'checked' : ''}><span>${t.titel}</span></label>`).join('')}</div></fieldset>
    <div class="zweifeld"><label class="feld"><span>Aufteilung</span><select name="einzeln"><option value="">Ein Bild</option><option value="1">Einzelne Bilder</option></select></label><label class="feld"><span>Farben</span><select name="dunkel"><option value="">Hell</option><option value="1">Dunkel</option></select></label></div>
    <p class="klein" id="teilh" role="alert">Verlaufsdiagramme übernehmen deinen Filter aus dem Verlauf.</p><div class="knoepfe"><button type="button" class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt">Vorschau</button></div></form>`);
}
async function teilenBauen(f) {
  const wahl = [...f.querySelectorAll('[name=t]:checked')].map(x => x.value); if (!wahl.length) { $('#teilh').textContent = 'Wähle mindestens eine Grafik aus.'; return; }
  Z.teilwahl = wahl; bilder = await Bild.baue(teilbar().filter(t => wahl.includes(t.id)).map(t => ({...t, html:t.html()})), {dunkel:!!f.dunkel.value, einzeln:!!f.einzeln.value, unter:datum(M.at(-1))});
  const kann = navigator.canShare?.({files:bilder});
  dlg.innerHTML = `<h2>Vorschau</h2><div class="vorschau">${bilder.map(b => { const u = URL.createObjectURL(b); fotoUrls.add(u); return `<img src="${u}" alt="Vorschau des Bildes">`; }).join('')}</div><div class="knoepfe"><button class="k leise" data-a="teilen">Auswahl ändern</button>${kann ? '<button class="k leise" data-a="bildsichern">Sichern</button><button class="k haupt" data-a="bildsenden">Teilen</button>' : '<button class="k haupt" data-a="bildsichern">Bild sichern</button>'}</div>`;
}

/* ---------- CSV ---------- */
let csvD = null;
function csvStart() { dialog(`<h2>CSV importieren</h2><p>Wähle eine Tabelle, in der jede Zeile eine Messung ist. Kann deine bisherige App Ergebnisse als CSV exportieren, nimm diese Datei.</p><div class="knoepfe"><button class="k leise" data-a="dlgzu">Abbrechen</button><label class="k haupt datei">Datei wählen<input type="file" accept=".csv,.txt,text/csv,text/plain" data-c="csv"></label></div>`); }
function csvAuswerten() {
  const {kopf, zeilen, zu} = csvD, da = new Set(E.demo ? [] : M.map(m => m.datum + (m.zeit || ''))), neu = []; let ohne = 0, doppelt = 0;
  const id = zu.indexOf('datum'), iz = zu.indexOf('zeit');
  for (const z of zeilen) {
    const d = csvDatum(iz >= 0 && z[id] && !/\d:\d/.test(z[id]) ? z[id].trim() + ' ' + (z[iz] || '').trim().slice(0,5) : z[id]) || csvDatum(z[id]), werte = {}; let notiz = '', geraet = '';
    zu.forEach((k,i) => { if (k === 'notiz') notiz = z[i] || ''; else if (k === 'geraet') geraet = (z[i] || '').trim().slice(0,60); else if (WM[k]) { let v = leseZahl(String(z[i] ?? '').replace(/[^\d.,−-]+$/, '')); if (v > 0 || (v < 0 && WM[k].min < 0)) { if (/\(?\blbs?\b/i.test(kopf[i]) && WM[k].e === 'kg') v = runde(v*.45359237, 2); if (k === 'whr' && v > 5) v /= 100; werte[k] = v; } } });
    if (!d || werte.gewicht == null) { ohne++; continue; }
    const s = d.datum + d.zeit; if (da.has(s)) { doppelt++; continue; } da.add(s);
    neu.push({id:neueId(), ...d, werte, umstaende:[], notiz:notiz.slice(0,2000), geraet, qr:'', fotos:[]});
  }
  return {neu, ohne, doppelt};
}
function csvVorschau() {
  const r = csvAuswerten(); csvD.neu = r.neu;
  const warn = r.neu.reduce((s,m) => s + (pruefe(m.werte).length ? 1 : 0), 0);
  const opt = k => `<option value="">Nicht übernehmen</option><option value="datum" ${k === 'datum' ? 'selected' : ''}>Datum</option><option value="zeit" ${k === 'zeit' ? 'selected' : ''}>Uhrzeit</option>${W.map(w => `<option value="${w.k}" ${w.k === k ? 'selected' : ''}>${w.n}${w.e ? ` (${w.e})` : ''}</option>`).join('')}<option value="geraet" ${k === 'geraet' ? 'selected' : ''}>Gerät</option><option value="notiz" ${k === 'notiz' ? 'selected' : ''}>Notiz</option>`;
  dlg.innerHTML = `<h2>Spalten zuordnen</h2><p role="status">${r.neu.length} neue ${r.neu.length === 1 ? 'Messung' : 'Messungen'}${r.doppelt ? `, ${r.doppelt} schon vorhanden` : ''}${r.ohne ? `, ${r.ohne} ohne Datum oder Gewicht` : ''}.${warn ? ` Bei ${warn} davon sehen Werte ungewöhnlich aus, prüf die Zuordnung.` : ''}</p>
    <div class="csvliste">${csvD.kopf.map((h,i) => `<label><span>${esc(h || 'Spalte ' + (i+1))}<small>${esc(csvD.zeilen.find(z => z[i]?.trim())?.[i]?.slice(0,30) ?? 'leer')}</small></span><select data-c="csvzu" data-i="${i}">${opt(csvD.zu[i])}</select></label>`).join('')}</div>
    <div class="knoepfe"><button class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt" data-a="csvja" ${r.neu.length ? '' : 'disabled'}>Übernehmen</button></div>`;
}
async function csvLaden(datei) {
  const buf = await datei.arrayBuffer(); let t; try { t = new TextDecoder('utf-8',{fatal:true}).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
  const z = csvLesen(t); if (z.length < 2) return toast('In der Datei sind keine Messungen');
  const zu = [], sch = new Set(); for (const h of z[0]) { const k = csvSchluessel(h); zu.push(k && !sch.has(k) ? k : ''); if (k) sch.add(k); }
  csvD = {kopf:z[0], zeilen:z.slice(1), zu}; if (!dlg.open) dialog(''); csvVorschau();
}
function csvExport() {
  const ws = W.filter(w => M.some(m => m.werte[w.k] != null)), q = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s; };
  const t = '\ufeff' + [['Datum','Uhrzeit',...ws.map(csvKopf),'Gerät','Umstände','Notiz'].join(';'), ...M.map(m => [m.datum, m.zeit, ...ws.map(w => m.werte[w.k] == null ? '' : String(m.werte[w.k]).replace('.',',')), q(m.geraet), q((m.umstaende||[]).join(', ')), q(m.notiz)].join(';'))].join('\r\n');
  return dateiGeben(`Koerperwerk-${isoTag(new Date())}.csv`, t, 'text/csv');
}
function termin() {
  const d = naechsterTermin(), s = x => isoTag(x).replace(/-/g,''), e = new Date(d); e.setDate(e.getDate()+1);
  dateiGeben('Naechste-Messung.ics', ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Koerperwerk//DE','BEGIN:VEVENT',`UID:${neueId()}@koerperwerk`,`DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,'')}`,`DTSTART;VALUE=DATE:${s(d)}`,`DTEND;VALUE=DATE:${s(e)}`,'SUMMARY:Körperanalyse im Fitnessstudio','TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Körperanalyse','TRIGGER:PT8H','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n'), 'text/calendar');
}

/* ---------- Beispieldaten ---------- */
function beispiel() {
  const l = [], jetzt = new Date(), wob = [0,.4,-.3,.2,.5,-.2,.1,-.4,.3,0,-.2,.2];
  for (let i = 0; i < 12; i++) {
    const d = new Date(jetzt); d.setDate(d.getDate() - (11-i)*33 - 5); const x = i/11, r = (v,n) => runde(v,n);
    const smm = r(35.2 + 3.1*x + wob[i]*.5, 1), bfm = r(20.6 - 6.2*x + wob[(i+4)%12]*.8, 1), lbm = r(smm*1.765, 1), gew = r(lbm+bfm, 1), tbw = r(lbm*.733,1), ecw = r(tbw*(.379-.004*x),1);
    const w = {gewicht:gew, smm, bfm, pbf:r(bfm/gew*100,1), score:Math.round(74+11*x+wob[i]*2), icw:r(tbw-ecw,1), ecw, tbw, lbm, dlm:r(lbm-tbw,1), vfl:Math.round(9-4*x), whr:r(.93-.06*x,2), protein:r(tbw*.271,1), mineral:r(lbm*.0565,2), bmc:r(lbm*.0468,2), bcm:r((tbw-ecw)*1.433,1), adi:r(gew/72.1*100,0), au:r(32+x*1.5,1), amu:r(28+x*2,1)};
    const f = smm/36, g = bfm/16;
    Object.assign(w, {m_la:r(3.46*f,2), m_ra:r(3.62*f,2), m_ru:r(27.6*f,2), m_lb:r(9.72*f,2), m_rb:r(9.81*f,2), mp_la:r(101*f,1), mp_ra:r(106*f,1), mp_ru:r(101*f,1), mp_lb:r(94*f,1), mp_rb:r(95*f,1),
      f_la:r(.8*g,1), f_ra:r(.8*g,1), f_ru:r(8.6*g,1), f_lb:r(2.4*g,1), f_rb:r(2.4*g,1), fp_la:r(131*g,1), fp_ra:r(127*g,1), fp_ru:r(192*g,1), fp_lb:r(139*g,1), fp_rb:r(138*g,1)});
    l.push({id:'demo-'+i, datum:isoTag(d), zeit:'18:'+String(10+i*3), werte:w, umstaende:i%3 ? ['Vor dem Training'] : [], notiz:'', geraet:i === 2 ? 'InBody 770' : 'InBody 570', qr:'', fotos:[]});
  } return l;
}

/* ---------- Aktionen ---------- */
const A = {
  async tab(d) { if (!await formVerlassen()) return; Z.tab = d.t; Z.id = null; Z.werteAuf = false; zeichne(true); if (d.t === 'einstellungen') speicherInfo(); },
  async neu() { if (Z.form && !Z.form.id) return; if (!await formVerlassen()) return; const e = await DB.lese('werte','entwurf').catch(() => null); if (e?.werte && formGefuellt(e)) { Z.form = e; zeichne(true); toast('Dein Entwurf ist wieder da'); } else { formAuf(); zeichne(true); } },
  setz(d) { let v = d.v; if (d.n === 'zeitraum') Z.von = Z.bis = ''; if (d.n === 'vtab') v = v === 'true'; if (d.n === 'thema') { E.thema = v; thema(); sichereE(); } else Z[d.n] = d.n === 'zeitraum' && v !== 'alles' ? +v : v; zeichne(); if (Z.tab === 'einstellungen') speicherInfo(); },
  segment(d) { segDialog(d.s); }, info(d) { infoDialog(d.k); },
  mfainfo() { dialog('<h2>Muskel-Fett-Bild</h2><p>Die drei Balken vergleichen dich mit dem Normalwert für deine Größe. Die zwei Trennstriche begrenzen den Normbereich. Die Skala der drei Balken ist verschieden, wie auf dem InBody-Bogen.</p><p>Verbindest du die Balkenenden, entsteht eine Form. D heißt: Muskeln ragen heraus. I heißt: ausgeglichen. C heißt: Muskeln liegen zurück.</p><p class="klein">Als Normalgewicht gilt ein BMI von 22 bei Männern und 21,5 bei Frauen, als normaler Körperfettanteil 15 oder 23 %. Die Normbereiche können leicht von deinem Bogen abweichen.</p><div class="knoepfe"><button class="k haupt" data-a="dlgzu">Schließen</button></div>'); },
  detail(d) { Z.tab = 'detail'; Z.id = d.id; zeichne(true); }, liste(d) { Z.tab = 'liste'; Z.mtab = d.v || 'liste'; Z.id = null; zeichne(true); }, blaettern(d) { Z.id = d.id; zeichne(); },
  bearbeiten(d) { formAuf(M.find(m => m.id === d.id)); zeichne(true); },
  async formzu() { const f = Z.form; if (await formVerlassen(true)) zeichne(true); },
  async loeschen(d) { const m = M.find(x => x.id === d.id); if (!await frage('Messung löschen?', `Die Messung vom ${datum(m)} wird mit Notiz und Fotos gelöscht. Das lässt sich nicht rückgängig machen.`, 'Messung löschen')) return;
    try { await DB.schreibe(['messungen','fotos'], (a,b) => { a.delete(m.id); (m.fotos||[]).forEach(f => b.delete(f)); }); } catch { return toast('Löschen hat nicht geklappt'); }
    M = M.filter(x => x !== m); Z.id = null; zeichne(true); toast('Messung gelöscht'); },
  umstand(d, el) { const u = Z.form.umstaende, i = u.indexOf(d.v); i < 0 ? u.push(d.v) : u.splice(i,1); el.setAttribute('aria-pressed', i < 0); leisteZeigen(); entwurf(); },
  async fotoweg(d) { formMerken(); const f = Z.form; f.fotos = f.fotos.filter(x => x !== d.id); f.weg.push(d.id); zeichne(); entwurf(); },
  async foto(d) { dialog(`<img class="gross" data-foto="${esc(d.id)}" alt="Foto zur Messung"><div class="knoepfe"><button class="k haupt" data-a="dlgzu">Schließen</button></div>`); fotosLaden(); },
  trotzdem() { formSpeichern(true); }, zielneu() { zielDialog(); },
  async zielweg(d) { E.ziele = E.ziele.filter(z => z.id !== d.id); await sichereE(); zeichne(); toast('Ziel gelöscht'); },
  qr() { return qrStart(); },
  kachelwahl() { const ks = ['gewicht','smm','pbf','bfm','bmi','score','vfl','whr','lbm','tbw','smi','ffmi','bmr']; dialog(`<h2>Kacheln anpassen</h2><form data-f="kacheln" novalidate>${[0,1,2].map(i => `<label class="feld"><span>Kachel ${i+1}</span><select name="k${i}">${ks.map(k => `<option value="${k}" ${E.kacheln[i] === k ? 'selected' : ''}>${WM[k].n}</option>`).join('')}</select></label>`).join('')}<p class="klein" id="kh" role="alert"></p><div class="knoepfe"><button type="button" class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt">Übernehmen</button></div></form>`); },
  diawahl() { dialog(`<h2>Diagramme auswählen</h2><form data-f="diawahl" novalidate><div class="teilliste">${VERLAUF.map(k => `<label class="haken"><input type="checkbox" name="d" value="${k}" ${E.diaAus.includes(k) ? '' : 'checked'}><span>${WM[k].n}</span></label>`).join('')}</div><div class="knoepfe"><button type="button" class="k leise" data-a="dlgzu">Abbrechen</button><button class="k haupt">Übernehmen</button></div></form>`); }, teilen() { teilenDialog(); },
  async filterweg() { E.aus = []; E.geraeteAus = []; Z.zeitraum = 'alles'; Z.von = Z.bis = ''; await sichereE(); zeichne(); },
  async bildsenden() { const f = bilder; if (!f) return;
    if (navigator.canShare?.({files:f})) { try { await navigator.share({files:f}); dlg.close(); } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt. Sichere das Bild stattdessen.'); } } else A.bildsichern(); },
  bildsichern() { bilder?.forEach((d,i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(d); a.download = d.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }, i*300)); },
  termin() { termin(); }, csv() { csvStart(); }, csvex() { csvExport(); }, sichern() { M.length && !E.demo ? sichernDialog() : toast('Es gibt noch keine eigenen Messungen zu sichern'); },
  async sicherndatei() { if (await dateiGeben(fertig.name, fertig.text, 'application/json')) { E.sicherung = Date.now(); await sichereE(); dlg.close(); fertig = null; zeichne(); speicherInfo(); toast('Sicherung erstellt'); } },
  async csvja() { const n = csvD.neu, war = E.demo; const e2 = {...E, demo:false}; if (war) { e2.ziele = []; if (e2.profil?.demo) e2.profil = null; }
    try { await DB.schreibe(['messungen','werte'], (a,w) => { if (war) a.clear(); n.forEach(m => a.put(m)); w.put(e2,'einstellungen'); }); } catch { return toast('Import hat nicht geklappt'); }
    E = e2; M = (war ? [] : M).concat(n); berechne(); csvD = null; dlg.close(); Z.tab = 'dashboard'; zeichne(true); toast(`${n.length} ${n.length === 1 ? 'Messung' : 'Messungen'} importiert`); },
  async demo() { NORMEN_AKT = {}; const l = beispiel(); if (!E.profil) E.profil = {geschlecht:'m', groesse:181, demo:true}; E.demo = true; E.ziele = [{id:neueId(), k:'smm', ziel:40, start:35.2},{id:neueId(), k:'pbf', ziel:14, start:24.9}]; await DB.schreibe(['messungen','werte'], (a,w) => { l.forEach(m => a.put(m)); w.put(E,'einstellungen'); }); M = l; berechne(); Z.tab = 'dashboard'; Z.basis = 'beginn'; zeichne(true); },
  async demoweg() { E.demo = false; E.aus = []; E.geraeteAus = []; E.ziele = []; if (E.profil?.demo) E.profil = null; await DB.schreibe(['messungen','werte'], (a,w) => { a.clear(); w.put(E,'einstellungen'); }); M = []; NORMEN_AKT = {}; Z.id = null; Z.tab = 'dashboard'; zeichne(true); toast('Beispieldaten entfernt'); },
  async alles() { if (!await frage('Wirklich alles löschen?', 'Alle Messungen, Fotos, Ziele und Einstellungen verschwinden von diesem Gerät. Ohne Sicherung sind sie endgültig weg.', 'Alles löschen')) return;
    await DB.schreibe(['messungen','fotos','werte'], (a,b,c) => { a.clear(); b.clear(); c.clear(); }); M = []; NORMEN_AKT = {}; E = {...structuredClone(E0), autoUpdate:E.autoUpdate, version:VERSION}; await sichereE(); thema(); Z.tab = 'dashboard'; zeichne(true); toast('Alle Daten gelöscht'); },
  dlgzu() { dlg.close(); }, dlgja() { dlg.close('ja'); },
  updpruefen() { return updatePruefen(); }, updholen() { return updateHolen(); },
};
async function formVerlassen(abbruch) {
  if (!Z.form) return true; formMerken(); clearTimeout(et); const f = Z.form;
  if (!f.id && !abbruch) { await DB.schreibe('werte', l => l.put(f,'entwurf')).catch(() => {}); Z.form = null; return true; } // Entwurf bleibt erhalten
  const alt = f.id ? (() => { const m = M.find(x => x.id === f.id); formAuf(m); const o = Z.form; Z.form = f; return o; })() : null, kern = x => JSON.stringify([x.datum,x.zeit,x.notiz,x.geraet,x.qr,Object.entries(x.werte).sort(),x.umstaende,x.fotos]);
  const geaendert = f.id ? kern(f) !== kern(alt) : formGefuellt(f);
  if (geaendert && !await frage('Eingaben verwerfen?', 'Deine Änderungen sind noch nicht gespeichert.', 'Verwerfen')) return false;
  await DB.schreibe(['fotos','werte'], (b,w) => { f.neu.forEach(x => b.delete(x)); if (!f.id) entwurfWeg(w); }).catch(() => {});
  Z.form = null; return true;
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el?.closest('#nav') && Date.now() - wischEnde < 350) return; if (el && !el.disabled) { if (el.closest('#toast')) $('#toast').className = ''; Promise.resolve(A[el.dataset.a]?.(el.dataset, el)).catch(x => { console.error(x); toast('Das hat nicht geklappt'); }); } });
document.addEventListener('change', async e => {
  const el = e.target, c = el.dataset.c; if (!c) return;
  const datei = el.files?.[0];
  if (c === 'gruppe') { Z.gruppe = el.value; zeichne(); }
  if (c === 'va' || c === 'vb') { if (!Z.va) Z.va = M[0].id; if (!Z.vb) Z.vb = M.at(-1).id; Z[c] = el.value; zeichne(); }
  if (c === 'autoupdate') { E.autoUpdate = el.checked; E.updateFrei = 0; await sichereE(); if (E.autoUpdate) updatePruefen(true); }
  if (c === 'abstand') { E.abstand = +el.value; await sichereE(); }
  if (c === 'von' || c === 'bis') { if (Z.zeitraum !== 'eigen') Z.von = Z.bis = ''; Z[c] = el.value; Z.zeitraum = Z.von || Z.bis ? 'eigen' : 'alles'; zeichne(); }
  if (c === 'ausmess' || c === 'geraetaus') { const n = c === 'ausmess' ? 'aus' : 'geraeteAus', w = c === 'ausmess' ? el.dataset.id : el.dataset.g; E[n] = E[n].filter(x => x !== w); if (!el.checked) E[n].push(w); await sichereE(); zeichne(); }
  if (c === 'qrfoto' && datei) { el.value = ''; let t = null; try { t = await QR.ausDatei(datei); } catch {} if (t) qrDa(t); else if ($('#qrtext')) $('#qrtext').textContent = 'Auf dem Foto ist kein QR-Code lesbar. Fotografiere ihn näher, gerade und ohne Schatten.'; }
  if (c === 'csvzu') { const i = +el.dataset.i, k = el.value; if (k) csvD.zu = csvD.zu.map(x => x === k ? '' : x); csvD.zu[i] = k; const y = $('.csvliste').scrollTop; csvVorschau(); $('.csvliste').scrollTop = y; $(`[data-c=csvzu][data-i="${i}"]`).focus(); }
  if (c === 'csv' && datei) await csvLaden(datei).catch(() => toast('Die Datei lässt sich nicht lesen'));
  if (c === 'restore' && datei) { el.value = ''; await wiederherstellen(datei); }
  if (c === 'foto' && el.files.length) {
    formMerken(); const f = Z.form;
    for (const d of [...el.files]) try { const x = {id:neueId(), daten:await bildVerkleinern(d)}; await DB.schreibe('fotos', l => l.put(x)); f.fotos.push(x.id); f.neu.push(x.id); } catch { toast('Ein Foto ließ sich nicht hinzufügen'); }
    if (Z.form === f) { formMerken(); zeichne(); entwurf(); }
  }
});
document.addEventListener('toggle', e => { if (e.target.matches?.('[data-filter]')) Z.filterAuf = e.target.open; if (e.target.matches?.('[data-werte]')) Z.werteAuf = e.target.open; }, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-a]')) { e.preventDefault(); A[e.target.dataset.a]?.(e.target.dataset, e.target); } });
document.addEventListener('input', e => { if (e.target.closest('form[data-f=messung]')) { e.target.classList.remove('falsch'); leisteZeigen(); entwurf(); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, art = f.dataset.f;
  if (art === 'messung') return formSpeichern();
  if (art === 'profil') {
    let g = leseZahl(f.groesse.value); if (g > 1 && g < 2.5) g *= 100;
    if (!(g >= 100 && g <= 230)) { f.groesse.classList.add('falsch'); f.groesse.focus(); return toast('Gib deine Größe in Zentimetern an, zum Beispiel 180'); }
    const s = f.smmNormal ? leseZahl(f.smmNormal.value) : null; if (s != null && !(s > 5 && s < 80)) { f.smmNormal.classList.add('falsch'); return toast('Der Normalwert liegt meist zwischen 15 und 50 kg'); }
    E.profil = {geschlecht:f.geschlecht.value, groesse:runde(g,1), smmNormal:s || null}; await sichereE(); berechne(); zeichne(); speicherInfo(); toast('Profil gespeichert');
  }
  if (art === 'ziel') {
    const k = f.k.value, z = leseZahl(f.ziel.value), w = WM[k], h = $('#zielhinweis'), jetzt = reihe(k).at(-1).v, n = norm(k, E.profil);
    if (z == null || Number.isNaN(z) || z < w.min || z > w.max) { h.textContent = `Gib einen Zielwert zwischen ${zahl(w.min,0)} und ${mitEinheit(w.max,k)} ein.`; return; }
    if (runde(z,w.d) === runde(jetzt,w.d)) { h.textContent = 'Das ist dein aktueller Wert.'; return; }
    if (['pbf','bfm','gewicht'].includes(k) && n && z < n[0] && z < jetzt && f.dataset.ok !== String(z)) { f.dataset.ok = String(z); h.textContent = `Das liegt unter dem Normbereich (ab ${mitEinheit(n[0],k)}). Sprich so ein Ziel am besten ärztlich ab. Tippe noch einmal auf „Ziel speichern“, wenn du es trotzdem setzen willst.`; return; }
    E.ziele = E.ziele.filter(x => x.k !== k).concat({id:neueId(), k, ziel:z, start:jetzt}); await sichereE(); dlg.close(); zeichne(); toast('Ziel gespeichert');
  }
  if (art === 'kacheln') { const l = [f.k0.value, f.k1.value, f.k2.value]; if (new Set(l).size < 3) { $('#kh').textContent = 'Wähle drei verschiedene Werte.'; return; } E.kacheln = l; await sichereE(); dlg.close(); zeichne(); }
  if (art === 'diawahl') { E.diaAus = [...f.querySelectorAll('[name=d]:not(:checked)')].map(x => x.value); await sichereE(); dlg.close(); zeichne(); }
  if (art === 'teilen') { const b = f.querySelector('.haupt'); b.disabled = true; try { await teilenBauen(f); } catch (x) { console.error(x); $('#teilh').textContent = 'Das Bild ließ sich nicht erstellen. Wähle weniger Grafiken.'; } b.disabled = false; }
  if (art === 'sichern') { if (f.pw.value !== f.pw2.value) { $('#pwh').textContent = 'Die Passwörter stimmen nicht überein.'; return; } const b = f.querySelector('.haupt'); b.disabled = true; b.textContent = 'Wird erstellt'; try { await sicherungBauen(f.pw.value); } catch (x) { console.error(x); dlg.close(); toast('Die Sicherung ließ sich nicht erstellen'); } }
  if (art === 'oeffnen') { let o; try { o = await sicherungEntschluesseln(f.geheim, f.pw.value); } catch { $('#pwh').textContent = 'Das Passwort stimmt nicht oder die Datei ist beschädigt.'; return; } dlg.close(); setTimeout(() => uebernehmen(o), 50); }
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
addEventListener('pagehide', () => { if (Z.form && !Z.form.id) { formMerken(); DB.schreibe('werte', l => l.put(Z.form,'entwurf')).catch(() => {}); } });

// Zoom mit zwei Fingern abschalten, iOS beachtet die Angabe im Viewport nicht immer.
for (const t of ['gesturestart','gesturechange']) document.addEventListener(t, e => { if (matchMedia('(pointer:coarse)').matches) e.preventDefault(); }, {passive:false});

/* ---------- Start ---------- */
(async () => {
  try { E = {...E, ...(await DB.lese('werte','einstellungen'))}; M = await DB.alle('messungen'); }
  catch (e) { app.innerHTML = '<div class="leer"><h1>Kein Zugriff auf den Speicher</h1><p>Die App braucht den Speicher deines Browsers. Schalte den privaten Modus aus und lade die Seite neu.</p></div>'; return; }
  try { const t = sessionStorage.getItem('kw-reiter'); sessionStorage.removeItem('kw-reiter'); if (['dashboard','detail','verlauf','liste','einstellungen'].includes(t)) Z.tab = t; } catch {}
  thema(); berechne(); zeichne(true); if (Z.tab === 'einstellungen') speicherInfo();
  if (E.version !== VERSION) { const alt = E.version; E.version = VERSION; E.updateFrei = 0; await sichereE(); if (alt || M.length) toast(`Aktualisiert auf Version ${VERSION}`); }
  updateStarten().catch(e => console.warn('Offline-Betrieb nicht verfügbar', e));
})();
